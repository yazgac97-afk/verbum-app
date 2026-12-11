#!/usr/bin/env python3
"""
Verbum Android APK builder — no Android SDK required.

Produces a WebView-based APK that loads assets/index.html (the same single-file Verbum app
used on the web and Windows). Everything is generated here from scratch:
  • classes.dex      — a tiny hand-assembled DEX (MainActivity + WebChromeClient + JS bridge)
  • AndroidManifest  — binary XML (AXML)
  • resources.arsc   — one mipmap entry for the launcher icon
  • v1 (JAR) signature with a persistent RSA key (keep verbum-release-key.pem to ship updates
    that install over the previous version without losing data).

Usage:  python3 build_apk.py <index.html> <icon-192.png> <out.apk> [key.pem]
"""
import hashlib, struct, sys, zlib, zipfile, io, base64, os, datetime

PKG = 'com.verbum.app'
# Version comes from package.json (single source of truth). versionCode = major*10000 + minor*100 + patch,
# which always increases (v0.1 shipped as code 1, v0.2.0 = 200).
def _version():
    import json
    try:
        v = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'package.json')))['version']
        a, b, c = (int(x) for x in v.split('-')[0].split('.'))
        return a * 10000 + b * 100 + c, v
    except Exception:
        return 200, '0.2.0'
VERSION_CODE, VERSION_NAME = _version()
MIN_SDK, TARGET_SDK = 24, 29
BG = 0xFF121212  # graphite — the default theme background (also the status and navigation bar colour)

def uleb(n):
    out = bytearray()
    while True:
        b = n & 0x7F; n >>= 7
        if n: out.append(b | 0x80)
        else: out.append(b); return bytes(out)

def align(buf, a):
    while len(buf) % a: buf.append(0)

# ───────────────────────────────── DEX ─────────────────────────────────
MA = f'L{PKG.replace(".", "/")}/MainActivity;'
CH = f'L{PKG.replace(".", "/")}/Chrome;'
BR = f'L{PKG.replace(".", "/")}/Bridge;'
VA = f'L{PKG.replace(".", "/")}/Vault;'
SP = f'L{PKG.replace(".", "/")}/Speech;'
VO = f'L{PKG.replace(".", "/")}/Voice;'    # v0.5.5: speech input through the system recogniser (RecognizerIntent)
AL = 'Ljava/util/ArrayList;'   # v0.4: native text-to-speech (Android WebView has no speechSynthesis)
TTS, TTSL, LOCALE, FLOAT = 'Landroid/speech/tts/TextToSpeech;', 'Landroid/speech/tts/TextToSpeech$OnInitListener;', 'Ljava/util/Locale;', 'Ljava/lang/Float;'
ACT, WV, WS, WCC, VC, FCP = 'Landroid/app/Activity;', 'Landroid/webkit/WebView;', 'Landroid/webkit/WebSettings;', 'Landroid/webkit/WebChromeClient;', 'Landroid/webkit/ValueCallback;', 'Landroid/webkit/WebChromeClient$FileChooserParams;'
INTENT, STR, OBJ, CTX, VIEW, WIN, BUNDLE, URIARR, CS = 'Landroid/content/Intent;', 'Ljava/lang/String;', 'Ljava/lang/Object;', 'Landroid/content/Context;', 'Landroid/view/View;', 'Landroid/view/Window;', 'Landroid/os/Bundle;', '[Landroid/net/Uri;', 'Ljava/lang/CharSequence;'
JSI = 'Landroid/webkit/JavascriptInterface;'
# Android Keystore (API 23+) types used by the Vault class
KS, KEY, KG, KGPS, KGB, CIPHER, B64, GCM, APS, SK, LSP = 'Ljava/security/KeyStore;', 'Ljava/security/Key;', 'Ljavax/crypto/KeyGenerator;', 'Landroid/security/keystore/KeyGenParameterSpec;', 'Landroid/security/keystore/KeyGenParameterSpec$Builder;', 'Ljavax/crypto/Cipher;', 'Landroid/util/Base64;', 'Ljavax/crypto/spec/GCMParameterSpec;', 'Ljava/security/spec/AlgorithmParameterSpec;', 'Ljavax/crypto/SecretKey;', 'Ljava/security/KeyStore$LoadStoreParameter;'
SARR, BARR, CARR = '[Ljava/lang/String;', '[B', '[C'

def M(cls, name, ret, *params): return (cls, name, ret, tuple(params))
def F(cls, name, typ): return (cls, name, typ)

FIELDS = {
    'web': F(MA, 'web', WV), 'cb': F(MA, 'cb', VC), 'ch_a': F(CH, 'a', MA), 'br_a': F(BR, 'a', MA),
    'sp_tts': F(SP, 'tts', TTS),   # static
    'vo_text': F(VO, 'heard', STR),  # static: null = waiting, '' = cancelled / nothing heard, else the transcript
}
METH = {
    'act_init': M(ACT, '<init>', 'V'), 'act_onCreate': M(ACT, 'onCreate', 'V', BUNDLE), 'reqFeature': M(ACT, 'requestWindowFeature', 'Z', 'I'),
    'getWindow': M(ACT, 'getWindow', WIN), 'statusColor': M(WIN, 'setStatusBarColor', 'V', 'I'), 'navColor': M(WIN, 'setNavigationBarColor', 'V', 'I'),
    'wv_init': M(WV, '<init>', 'V', CTX), 'wv_bg': M(WV, 'setBackgroundColor', 'V', 'I'), 'getSettings': M(WV, 'getSettings', WS),
    'js': M(WS, 'setJavaScriptEnabled', 'V', 'Z'), 'dom': M(WS, 'setDomStorageEnabled', 'V', 'Z'), 'dbs': M(WS, 'setDatabaseEnabled', 'V', 'Z'), 'tzoom': M(WS, 'setTextZoom', 'V', 'I'),
    'fa': M(WS, 'setAllowFileAccess', 'V', 'Z'), 'faf': M(WS, 'setAllowFileAccessFromFileURLs', 'V', 'Z'), 'uaf': M(WS, 'setAllowUniversalAccessFromFileURLs', 'V', 'Z'),
    'media': M(WS, 'setMediaPlaybackRequiresUserGesture', 'V', 'Z'),
    'setChrome': M(WV, 'setWebChromeClient', 'V', WCC), 'addJs': M(WV, 'addJavascriptInterface', 'V', OBJ, STR), 'loadUrl': M(WV, 'loadUrl', 'V', STR),
    'setContent': M(ACT, 'setContentView', 'V', VIEW), 'canGoBack': M(WV, 'canGoBack', 'Z'), 'goBack': M(WV, 'goBack', 'V'), 'act_back': M(ACT, 'onBackPressed', 'V'),
    'parseResult': M(FCP, 'parseResult', URIARR, 'I', INTENT), 'onReceive': M(VC, 'onReceiveValue', 'V', OBJ),
    'wcc_init': M(WCC, '<init>', 'V'), 'obj_init': M(OBJ, '<init>', 'V'),
    'intent_init': M(INTENT, '<init>', 'V', STR), 'addCategory': M(INTENT, 'addCategory', INTENT, STR), 'setType': M(INTENT, 'setType', INTENT, STR),
    'putExtra': M(INTENT, 'putExtra', INTENT, STR, STR), 'chooser': M(INTENT, 'createChooser', INTENT, INTENT, CS), 'addFlags': M(INTENT, 'addFlags', INTENT, 'I'),
    'startForResult': M(ACT, 'startActivityForResult', 'V', INTENT, 'I'), 'startActivity': M(ACT, 'startActivity', 'V', INTENT),
    # own methods
    'ma_init': M(MA, '<init>', 'V'), 'ma_onCreate': M(MA, 'onCreate', 'V', BUNDLE), 'ma_back': M(MA, 'onBackPressed', 'V'), 'ma_result': M(MA, 'onActivityResult', 'V', 'I', 'I', INTENT),
    'ch_init': M(CH, '<init>', 'V', MA), 'ch_show': M(CH, 'onShowFileChooser', 'Z', WV, VC, FCP),
    'br_init': M(BR, '<init>', 'V', MA), 'br_share': M(BR, 'share', 'V', STR, STR),
    'br_venc': M(BR, 'vaultEncrypt', STR, STR), 'br_vdec': M(BR, 'vaultDecrypt', STR, STR),
    'va_key': M(VA, 'key', KEY), 'va_enc': M(VA, 'enc', STR, STR), 'va_dec': M(VA, 'dec', STR, STR),
    # framework methods used by Vault
    'ks_get': M(KS, 'getInstance', KS, STR), 'ks_load': M(KS, 'load', 'V', LSP), 'ks_key': M(KS, 'getKey', KEY, STR, CARR),
    'kg_get': M(KG, 'getInstance', KG, STR, STR), 'kg_init': M(KG, 'init', 'V', APS), 'kg_gen': M(KG, 'generateKey', SK),
    'kgb_init': M(KGB, '<init>', 'V', STR, 'I'), 'kgb_modes': M(KGB, 'setBlockModes', KGB, SARR), 'kgb_pads': M(KGB, 'setEncryptionPaddings', KGB, SARR), 'kgb_build': M(KGB, 'build', KGPS),
    'ci_get': M(CIPHER, 'getInstance', CIPHER, STR), 'ci_init2': M(CIPHER, 'init', 'V', 'I', KEY), 'ci_init3': M(CIPHER, 'init', 'V', 'I', KEY, APS),
    'ci_final': M(CIPHER, 'doFinal', BARR, BARR), 'ci_iv': M(CIPHER, 'getIV', BARR),
    'b64_enc': M(B64, 'encodeToString', STR, BARR, 'I'), 'b64_dec': M(B64, 'decode', BARR, STR, 'I'),
    'gcm_init': M(GCM, '<init>', 'V', 'I', BARR),
    'str_bytes': M(STR, 'getBytes', BARR, STR), 'str_concat': M(STR, 'concat', STR, STR), 'str_index': M(STR, 'indexOf', 'I', STR),
    'str_sub2': M(STR, 'substring', STR, 'I', 'I'), 'str_sub1': M(STR, 'substring', STR, 'I'), 'str_init': M(STR, '<init>', 'V', BARR, STR),
    # v0.4 text-to-speech
    'br_speak': M(BR, 'speak', 'I', STR, STR, STR), 'br_stop': M(BR, 'stopSpeak', 'V'),
    'sp_say': M(SP, 'say', 'I', CTX, STR, STR, STR), 'sp_stop': M(SP, 'stop', 'V'),
    'tts_init': M(TTS, '<init>', 'V', CTX, TTSL), 'tts_lang': M(TTS, 'setLanguage', 'I', LOCALE), 'tts_rate': M(TTS, 'setSpeechRate', 'I', 'F'),
    'tts_speak': M(TTS, 'speak', 'I', CS, 'I', BUNDLE, STR), 'tts_stop': M(TTS, 'stop', 'I'),
    'loc_tag': M(LOCALE, 'forLanguageTag', LOCALE, STR), 'flt_parse': M(FLOAT, 'parseFloat', 'F', STR),
    # v0.5.5 speech input: the system speech recogniser is started with startActivityForResult (request 77);
    # the app itself needs no microphone permission. Results land in Voice.heard and are polled by the page.
    'br_listen': M(BR, 'listen', 'I', STR), 'br_heard': M(BR, 'heard', STR),
    'vo_listen': M(VO, 'listen', 'I', ACT, STR), 'vo_done': M(VO, 'done', 'V', 'I', INTENT), 'vo_heard': M(VO, 'heard', STR),
    'getSAL': M(INTENT, 'getStringArrayListExtra', AL, STR), 'al_size': M(AL, 'size', 'I'), 'al_get': M(AL, 'get', OBJ, 'I'), 'obj_str': M(OBJ, 'toString', STR),
}
STATIC = {'va_key', 'va_enc', 'va_dec', 'sp_say', 'sp_stop', 'vo_listen', 'vo_done', 'vo_heard'}
CONST_STRINGS = ['VerbumAndroid', 'file:///android_asset/index.html', 'android.intent.action.GET_CONTENT', 'android.intent.category.OPENABLE', '*/*',
                 'android.intent.action.SEND', 'text/plain', 'android.intent.extra.TEXT', 'android.intent.extra.SUBJECT',
                 'AndroidKeyStore', 'verbum_vault', 'AES', 'GCM', 'NoPadding', 'AES/GCM/NoPadding', 'UTF-8', ':', '',
                 'android.speech.action.RECOGNIZE_SPEECH', 'android.speech.extra.LANGUAGE_MODEL', 'free_form', 'android.speech.extra.LANGUAGE', 'android.speech.extra.RESULTS']

def shorty_char(t): return t if len(t) == 1 else 'L'
def shorty(ret, params): return shorty_char(ret) + ''.join(shorty_char(p) for p in params)

class Asm:
    """Minimal Dalvik assembler for the handful of instructions this app needs."""
    def __init__(s, ctx): s.ctx, s.code, s.labels, s.fix = ctx, [], {}, []
    def label(s, n): s.labels[n] = len(s.code)
    def _inv(s, op, regs, m):
        regs = list(regs); assert len(regs) <= 5
        A, g = len(regs), (regs + [0] * 5)
        s.code += [(A << 12) | (g[4] << 8) | op, s.ctx.midx(METH[m]), (g[3] << 12) | (g[2] << 8) | (g[1] << 4) | g[0]]
    def inv_virtual(s, regs, m): s._inv(0x6e, regs, m)
    def inv_super(s, regs, m): s._inv(0x6f, regs, m)
    def inv_direct(s, regs, m): s._inv(0x70, regs, m)
    def inv_static(s, regs, m): s._inv(0x71, regs, m)
    def inv_iface(s, regs, m): s._inv(0x72, regs, m)
    def move_result_obj(s, a): s.code += [(a << 8) | 0x0c]
    def move_result(s, a): s.code += [(a << 8) | 0x0a]
    def ret_void(s): s.code += [0x000e]
    def ret(s, a): s.code += [(a << 8) | 0x0f]
    def const4(s, a, v): s.code += [((v & 0xF) << 12) | (a << 8) | 0x12]
    def const16(s, a, v): s.code += [(a << 8) | 0x13, v & 0xFFFF]
    def const_high16(s, a, v): s.code += [(a << 8) | 0x15, (v >> 16) & 0xFFFF]
    def const32(s, a, v): s.code += [(a << 8) | 0x14, v & 0xFFFF, (v >> 16) & 0xFFFF]
    def const_str(s, a, txt): s.code += [(a << 8) | 0x1a, s.ctx.sidx(txt)]
    def new_inst(s, a, t): s.code += [(a << 8) | 0x22, s.ctx.tidx(t)]
    def iget_obj(s, a, b, f): s.code += [(b << 12) | (a << 8) | 0x54, s.ctx.fidx(FIELDS[f])]
    def iput_obj(s, a, b, f): s.code += [(b << 12) | (a << 8) | 0x5b, s.ctx.fidx(FIELDS[f])]
    def if_eqz(s, a, lbl): s.fix.append((len(s.code), lbl)); s.code += [(a << 8) | 0x38, 0]
    def if_nez(s, a, lbl): s.fix.append((len(s.code), lbl)); s.code += [(a << 8) | 0x39, 0]
    def new_array(s, a, size_reg, t): s.code += [(size_reg << 12) | (a << 8) | 0x23, s.ctx.tidx(t)]
    def aput_obj(s, val, arr, idx): s.code += [(val << 8) | 0x4d, (idx << 8) | arr]
    def ret_obj(s, a): s.code += [(a << 8) | 0x11]
    def move_exception(s, a): s.code += [(a << 8) | 0x0d]
    def add_lit8(s, a, b, lit): s.code += [(a << 8) | 0xd8, ((lit & 0xFF) << 8) | b]
    def sget_obj(s, a, f): s.code += [(a << 8) | 0x62, s.ctx.fidx(FIELDS[f])]
    def sput_obj(s, a, f): s.code += [(a << 8) | 0x69, s.ctx.fidx(FIELDS[f])]
    def if_ne(s, a, b, lbl): s.fix.append((len(s.code), lbl)); s.code += [(b << 12) | (a << 8) | 0x33, 0]
    def done(s):
        for pos, lbl in s.fix: s.code[pos + 1] = (s.labels[lbl] - pos) & 0xFFFF
        return s.code

class DexCtx:
    def __init__(s):
        strs = set(CONST_STRINGS); types = set()
        for c, n, t in FIELDS.values(): strs |= {n}; types |= {c, t}
        for c, n, r, p in METH.values(): strs |= {n, shorty(r, p)}; types |= {c, r, *p}
        types |= {JSI, OBJ}
        strs |= types
        s.strings = sorted(strs)
        s.smap = {x: i for i, x in enumerate(s.strings)}
        s.types = sorted(types, key=lambda t: s.smap[t])
        s.tmap = {t: i for i, t in enumerate(s.types)}
        protos = {(r, p) for c, n, r, p in METH.values()}
        s.protos = sorted(protos, key=lambda x: (s.tmap[x[0]], [s.tmap[t] for t in x[1]]))
        s.pmap = {x: i for i, x in enumerate(s.protos)}
        s.fields = sorted(set(FIELDS.values()), key=lambda f: (s.tmap[f[0]], s.smap[f[1]], s.tmap[f[2]]))
        s.fmap = {f: i for i, f in enumerate(s.fields)}
        s.methods = sorted(set(METH.values()), key=lambda m: (s.tmap[m[0]], s.smap[m[1]], s.pmap[(m[2], m[3])]))
        s.mmap = {m: i for i, m in enumerate(s.methods)}
    sidx = lambda s, x: s.smap[x]
    tidx = lambda s, x: s.tmap[x]
    fidx = lambda s, x: s.fmap[x]
    midx = lambda s, x: s.mmap[x]

def build_methods(ctx):
    code = {}
    # MainActivity.<init>
    a = Asm(ctx); a.inv_direct([0], 'act_init'); a.ret_void(); code['ma_init'] = (1, 1, 1, a.done())
    # MainActivity.onCreate(Bundle): v0..v3 locals, v4=this, v5=bundle
    a = Asm(ctx); T, B = 4, 5
    a.inv_super([T, B], 'act_onCreate')
    a.const4(0, 1); a.inv_virtual([T, 0], 'reqFeature')
    a.inv_virtual([T], 'getWindow'); a.move_result_obj(1)
    a.const32(0, BG); a.inv_virtual([1, 0], 'statusColor'); a.inv_virtual([1, 0], 'navColor')
    a.new_inst(1, WV); a.inv_direct([1, T], 'wv_init'); a.iput_obj(1, T, 'web')
    a.inv_virtual([1, 0], 'wv_bg')
    a.inv_virtual([1], 'getSettings'); a.move_result_obj(2)
    a.const4(3, 1)
    for m in ('js', 'dom', 'dbs', 'fa', 'faf', 'uaf'): a.inv_virtual([2, 3], m)
    a.const4(3, 0); a.inv_virtual([2, 3], 'media')
    # Text size is controlled inside the app (Settings → font size); stop the system font scale from
    # enlarging WebView text on top of it, which broke layouts on phones with a large system font.
    a.const16(3, 100); a.inv_virtual([2, 3], 'tzoom')
    a.new_inst(2, CH); a.inv_direct([2, T], 'ch_init'); a.inv_virtual([1, 2], 'setChrome')
    a.new_inst(2, BR); a.inv_direct([2, T], 'br_init'); a.const_str(3, 'VerbumAndroid'); a.inv_virtual([1, 2, 3], 'addJs')
    a.const_str(2, 'file:///android_asset/index.html'); a.inv_virtual([1, 2], 'loadUrl')
    a.inv_virtual([T, 1], 'setContent'); a.ret_void()
    code['ma_onCreate'] = (6, 2, 3, a.done())
    # MainActivity.onBackPressed(): v0, v1=this
    a = Asm(ctx)
    a.iget_obj(0, 1, 'web'); a.if_eqz(0, 'sup')
    a.inv_virtual([0], 'canGoBack'); a.move_result(0); a.if_eqz(0, 'sup')
    a.iget_obj(0, 1, 'web'); a.inv_virtual([0], 'goBack'); a.ret_void()
    a.label('sup'); a.inv_super([1], 'act_back'); a.ret_void()
    code['ma_back'] = (2, 1, 1, a.done())
    # MainActivity.onActivityResult(int,int,Intent): v0,v1, v2=this, v3 req, v4 res, v5 data
    #   request 77 (speech input) → Voice.done(res, data) inside a catch-all; any other request = file chooser.
    a = Asm(ctx)
    a.const16(0, 77); a.if_ne(3, 0, 'file')                   # units 0..3
    a.label('try'); a.inv_static([4, 5], 'vo_done')            # units 4..6 (try block)
    a.ret_void()                                               # unit 7
    a.label('h'); a.move_exception(0); a.ret_void()            # units 8..9
    a.label('file')
    a.iget_obj(0, 2, 'cb'); a.if_eqz(0, 'end')
    a.inv_static([4, 5], 'parseResult'); a.move_result_obj(1)
    a.inv_iface([0, 1], 'onReceive'); a.const4(0, 0); a.iput_obj(0, 2, 'cb')
    a.label('end'); a.ret_void()
    code['ma_result'] = (6, 4, 2, a.done(), [(a.labels['try'], 3, a.labels['h'])])
    # Chrome.<init>(MainActivity): v0=this, v1=act
    a = Asm(ctx); a.inv_direct([0], 'wcc_init'); a.iput_obj(1, 0, 'ch_a'); a.ret_void(); code['ch_init'] = (2, 2, 1, a.done())
    # Chrome.onShowFileChooser(WebView, ValueCallback, Params): v0..v2, v3=this, v4, v5=cb, v6
    a = Asm(ctx)
    a.iget_obj(0, 3, 'ch_a'); a.iget_obj(1, 0, 'cb'); a.if_eqz(1, 'skip')
    a.const4(2, 0); a.inv_iface([1, 2], 'onReceive')
    a.label('skip'); a.iput_obj(5, 0, 'cb')
    a.new_inst(1, INTENT); a.const_str(2, 'android.intent.action.GET_CONTENT'); a.inv_direct([1, 2], 'intent_init')
    a.const_str(2, 'android.intent.category.OPENABLE'); a.inv_virtual([1, 2], 'addCategory')
    a.const_str(2, '*/*'); a.inv_virtual([1, 2], 'setType')
    a.const16(2, 42); a.inv_virtual([0, 1, 2], 'startForResult')
    a.const4(0, 1); a.ret(0)
    code['ch_show'] = (7, 4, 3, a.done())
    # Bridge.<init>(MainActivity)
    a = Asm(ctx); a.inv_direct([0], 'obj_init'); a.iput_obj(1, 0, 'br_a'); a.ret_void(); code['br_init'] = (2, 2, 1, a.done())
    # Bridge.share(String name, String text): v0,v1, v2=this, v3=name, v4=text
    a = Asm(ctx)
    a.new_inst(0, INTENT); a.const_str(1, 'android.intent.action.SEND'); a.inv_direct([0, 1], 'intent_init')
    a.const_str(1, 'text/plain'); a.inv_virtual([0, 1], 'setType')
    a.const_str(1, 'android.intent.extra.TEXT'); a.inv_virtual([0, 1, 4], 'putExtra')
    a.const_str(1, 'android.intent.extra.SUBJECT'); a.inv_virtual([0, 1, 3], 'putExtra')
    a.inv_static([0, 3], 'chooser'); a.move_result_obj(0)
    a.const_high16(1, 0x10000000); a.inv_virtual([0, 1], 'addFlags')
    a.iget_obj(1, 2, 'br_a'); a.inv_virtual([1, 0], 'startActivity'); a.ret_void()
    code['br_share'] = (5, 3, 3, a.done())
    # Bridge.vaultEncrypt/vaultDecrypt(String): v0, v1=this, v2=s — wrapped in catch-all, returns "" on any failure
    for key, target in (('br_venc', 'va_enc'), ('br_vdec', 'va_dec')):
        a = Asm(ctx)
        a.inv_static([2], target); a.move_result_obj(0); a.ret_obj(0)   # units 0..4
        a.label('h'); a.move_exception(0); a.const_str(0, ''); a.ret_obj(0)
        code[key] = (3, 2, 1, a.done(), [(0, 4, a.labels['h'])])
    # Bridge.speak(String text, String lang, String rate) -> int: v0,v1, v2=this, v3..v5; catch-all returns -9
    a = Asm(ctx)
    a.iget_obj(1, 2, 'br_a'); a.inv_static([1, 3, 4, 5], 'sp_say'); a.move_result(0); a.ret(0)   # units 0..7
    a.label('h'); a.move_exception(0); a.const16(0, -9); a.ret(0)
    code['br_speak'] = (6, 4, 4, a.done(), [(0, 7, a.labels['h'])])
    # Bridge.stopSpeak(): v0, v1=this; catch-all
    a = Asm(ctx)
    a.inv_static([], 'sp_stop'); a.ret_void()   # units 0..3
    a.label('h'); a.move_exception(0); a.ret_void()
    code['br_stop'] = (2, 1, 0, a.done(), [(0, 3, a.labels['h'])])
    # Bridge.listen(String lang) -> int: v0,v1, v2=this, v3=lang; catch-all returns -9 (no recogniser, Voice failed…)
    a = Asm(ctx)
    a.iget_obj(1, 2, 'br_a'); a.inv_static([1, 3], 'vo_listen'); a.move_result(0); a.ret(0)   # units 0..6
    a.label('h'); a.move_exception(0); a.const16(0, -9); a.ret(0)
    code['br_listen'] = (4, 2, 2, a.done(), [(0, 7, a.labels['h'])])
    # Bridge.heard() -> String: v0, v1=this; catch-all returns ""
    a = Asm(ctx)
    a.inv_static([], 'vo_heard'); a.move_result_obj(0); a.ret_obj(0)   # units 0..4
    a.label('h'); a.move_exception(0); a.const_str(0, ''); a.ret_obj(0)
    code['br_heard'] = (2, 1, 0, a.done(), [(0, 5, a.labels['h'])])
    # Voice.listen(Activity, String lang) -> int (static): v0..v2 locals, v3=activity, v4=lang
    a = Asm(ctx)
    a.new_inst(0, INTENT); a.const_str(1, 'android.speech.action.RECOGNIZE_SPEECH'); a.inv_direct([0, 1], 'intent_init')
    a.const_str(1, 'android.speech.extra.LANGUAGE_MODEL'); a.const_str(2, 'free_form'); a.inv_virtual([0, 1, 2], 'putExtra')
    a.const_str(1, 'android.speech.extra.LANGUAGE'); a.inv_virtual([0, 1, 4], 'putExtra')
    a.const4(1, 0); a.sput_obj(1, 'vo_text')
    a.const16(1, 77); a.inv_virtual([3, 0, 1], 'startForResult')
    a.const4(1, 0); a.ret(1)
    code['vo_listen'] = (5, 2, 3, a.done())
    # Voice.done(int resultCode, Intent data) (static): v0..v2 locals, v3=res, v4=data. Stores "" unless RESULT_OK
    #   with at least one transcript, then the first (most likely) transcript.
    a = Asm(ctx)
    a.const_str(0, '')
    a.const4(1, -1); a.if_ne(3, 1, 'store')
    a.if_eqz(4, 'store')
    a.const_str(1, 'android.speech.extra.RESULTS'); a.inv_virtual([4, 1], 'getSAL'); a.move_result_obj(2)
    a.if_eqz(2, 'store')
    a.inv_virtual([2], 'al_size'); a.move_result(1); a.if_eqz(1, 'store')
    a.const4(1, 0); a.inv_virtual([2, 1], 'al_get'); a.move_result_obj(2)
    a.if_eqz(2, 'store')
    a.inv_virtual([2], 'obj_str'); a.move_result_obj(0)
    a.label('store'); a.sput_obj(0, 'vo_text'); a.ret_void()
    code['vo_done'] = (5, 2, 2, a.done())
    # Voice.heard() -> String (static)
    a = Asm(ctx); a.sget_obj(0, 'vo_text'); a.ret_obj(0); code['vo_heard'] = (1, 0, 0, a.done())
    # Speech.say(Context, String text, String lang, String rate) -> int  (static): v0..v4 locals, v5..v8 params
    #   first call creates the engine and returns -2 (initialising); later calls set language + rate and speak.
    a = Asm(ctx)
    a.sget_obj(0, 'sp_tts'); a.if_nez(0, 'have')
    a.new_inst(0, TTS); a.const4(1, 0); a.inv_direct([0, 5, 1], 'tts_init'); a.sput_obj(0, 'sp_tts')
    a.const4(1, -2); a.ret(1)
    a.label('have')
    a.inv_static([7], 'loc_tag'); a.move_result_obj(1); a.inv_virtual([0, 1], 'tts_lang')
    a.inv_static([8], 'flt_parse'); a.move_result(1); a.inv_virtual([0, 1], 'tts_rate')
    a.const4(2, 0); a.const4(3, 0); a.inv_virtual([0, 6, 2, 3, 3], 'tts_speak'); a.move_result(1); a.ret(1)
    code['sp_say'] = (9, 4, 5, a.done())
    # Speech.stop() (static): v0
    a = Asm(ctx)
    a.sget_obj(0, 'sp_tts'); a.if_eqz(0, 'end'); a.inv_virtual([0], 'tts_stop')
    a.label('end'); a.ret_void()
    code['sp_stop'] = (1, 0, 1, a.done())
    # Vault.key(): load or create the AES-256-GCM key 'verbum_vault' inside the Android Keystore
    a = Asm(ctx)
    a.const_str(0, 'AndroidKeyStore'); a.inv_static([0], 'ks_get'); a.move_result_obj(1)
    a.const4(2, 0); a.inv_virtual([1, 2], 'ks_load')
    a.const_str(2, 'verbum_vault'); a.const4(3, 0); a.inv_virtual([1, 2, 3], 'ks_key'); a.move_result_obj(4)
    a.if_nez(4, 'have')
    a.const_str(3, 'AES'); a.inv_static([3, 0], 'kg_get'); a.move_result_obj(5)
    a.new_inst(1, KGB); a.const4(3, 3); a.inv_direct([1, 2, 3], 'kgb_init')
    a.const4(3, 1); a.new_array(0, 3, SARR); a.const_str(2, 'GCM'); a.const4(3, 0); a.aput_obj(2, 0, 3); a.inv_virtual([1, 0], 'kgb_modes')
    a.const4(3, 1); a.new_array(0, 3, SARR); a.const_str(2, 'NoPadding'); a.const4(3, 0); a.aput_obj(2, 0, 3); a.inv_virtual([1, 0], 'kgb_pads')
    a.inv_virtual([1], 'kgb_build'); a.move_result_obj(0)
    a.inv_virtual([5, 0], 'kg_init'); a.inv_virtual([5], 'kg_gen'); a.move_result_obj(4)
    a.label('have'); a.ret_obj(4)
    code['va_key'] = (6, 0, 3, a.done())
    # Vault.enc(String): returns base64(iv) + ":" + base64(ciphertext); v0..v4, v5=s
    a = Asm(ctx)
    a.const_str(0, 'AES/GCM/NoPadding'); a.inv_static([0], 'ci_get'); a.move_result_obj(1)
    a.inv_static([], 'va_key'); a.move_result_obj(2)
    a.const4(3, 1); a.inv_virtual([1, 3, 2], 'ci_init2')
    a.const_str(0, 'UTF-8'); a.inv_virtual([5, 0], 'str_bytes'); a.move_result_obj(0)
    a.inv_virtual([1, 0], 'ci_final'); a.move_result_obj(2)
    a.inv_virtual([1], 'ci_iv'); a.move_result_obj(0)
    a.const4(3, 2); a.inv_static([0, 3], 'b64_enc'); a.move_result_obj(0)
    a.const_str(4, ':'); a.inv_virtual([0, 4], 'str_concat'); a.move_result_obj(0)
    a.inv_static([2, 3], 'b64_enc'); a.move_result_obj(2)
    a.inv_virtual([0, 2], 'str_concat'); a.move_result_obj(0)
    a.ret_obj(0)
    code['va_enc'] = (6, 1, 3, a.done())
    # Vault.dec(String "iv:ct"): v0..v5, v6=s
    a = Asm(ctx)
    a.const_str(0, ':'); a.inv_virtual([6, 0], 'str_index'); a.move_result(1)
    a.const4(2, 0); a.inv_virtual([6, 2, 1], 'str_sub2'); a.move_result_obj(0)
    a.const4(3, 2); a.inv_static([0, 3], 'b64_dec'); a.move_result_obj(4)
    a.add_lit8(1, 1, 1); a.inv_virtual([6, 1], 'str_sub1'); a.move_result_obj(0)
    a.inv_static([0, 3], 'b64_dec'); a.move_result_obj(5)
    a.new_inst(0, GCM); a.const16(1, 128); a.inv_direct([0, 1, 4], 'gcm_init')
    a.const_str(1, 'AES/GCM/NoPadding'); a.inv_static([1], 'ci_get'); a.move_result_obj(1)
    a.inv_static([], 'va_key'); a.move_result_obj(2)
    a.inv_virtual([1, 3, 2, 0], 'ci_init3')
    a.inv_virtual([1, 5], 'ci_final'); a.move_result_obj(5)
    a.new_inst(0, STR); a.const_str(1, 'UTF-8'); a.inv_direct([0, 5, 1], 'str_init')
    a.ret_obj(0)
    code['va_dec'] = (7, 1, 4, a.done())
    return code

CLASSES = [  # (class, super, instance fields, direct methods, virtual methods, annotated methods[, static fields])
    (MA, ACT, ['web', 'cb'], ['ma_init'], ['ma_onCreate', 'ma_back', 'ma_result'], []),
    (CH, WCC, ['ch_a'], ['ch_init'], ['ch_show'], []),
    (BR, OBJ, ['br_a'], ['br_init'], ['br_share', 'br_venc', 'br_vdec', 'br_speak', 'br_stop', 'br_listen', 'br_heard'], ['br_share', 'br_venc', 'br_vdec', 'br_speak', 'br_stop', 'br_listen', 'br_heard']),
    (VA, OBJ, [], ['va_key', 'va_enc', 'va_dec'], [], []),
    # Separate class so that, should it fail verification on some device, Bridge/Vault are unaffected
    # (Bridge catches any Throwable and returns -9; the web app then falls back).
    (SP, OBJ, [], ['sp_say', 'sp_stop'], [], [], ['sp_tts']),
    # Same isolation for speech input: MainActivity and Bridge only reach Voice inside catch-all blocks.
    (VO, OBJ, [], ['vo_listen', 'vo_done', 'vo_heard'], [], [], ['vo_text']),
]

def build_dex():
    ctx = DexCtx(); codes = build_methods(ctx)
    n_str, n_typ, n_pro, n_fld, n_met, n_cls = len(ctx.strings), len(ctx.types), len(ctx.protos), len(ctx.fields), len(ctx.methods), len(CLASSES)
    off = 0x70
    o_str = off; off += 4 * n_str
    o_typ = off; off += 4 * n_typ
    o_pro = off; off += 12 * n_pro
    o_fld = off; off += 8 * n_fld
    o_met = off; off += 8 * n_met
    o_cls = off; off += 32 * n_cls
    data_off = off
    data = bytearray()
    D = lambda: data_off + len(data)
    sections = []  # (type, count, offset)
    # code items
    align(data, 4); code_start = D(); code_off = {}
    for key, spec in codes.items():
        regs, ins, outs, insns = spec[:4]; tries = spec[4] if len(spec) > 4 else []
        align(data, 4); code_off[key] = D()
        data += struct.pack('<HHHHII', regs, ins, outs, len(tries), 0, len(insns)) + struct.pack('<%dH' % len(insns), *insns)
        if tries:
            if len(insns) % 2: data += b'\0\0'
            # one catch-all handler per try block
            handlers = bytearray(uleb(len(tries))); hoffs = []
            for start, count, addr in tries: hoffs.append(len(handlers)); handlers += bytes([0x00]) + uleb(addr)  # sleb128(0) = catch-all only
            for (start, count, addr), ho in zip(tries, hoffs): data += struct.pack('<IHH', start, count, ho)
            data += handlers
    sections.append((0x2001, len(codes), code_start))
    # type lists (proto params)
    align(data, 4); tl_start = D(); tl_off = {}; tl_count = 0
    for r, p in ctx.protos:
        if p and p not in tl_off:
            align(data, 4); tl_off[p] = D(); tl_count += 1
            data += struct.pack('<I', len(p)) + b''.join(struct.pack('<H', ctx.tidx(t)) for t in p)
    if tl_count: sections.append((0x1001, tl_count, tl_start))
    # string data
    sd_start = D(); sd_off = []
    for x in ctx.strings:
        sd_off.append(D()); data += uleb(len(x.encode('utf-16-le')) // 2) + x.encode('utf-8') + b'\0'
    sections.append((0x2002, n_str, sd_start))
    # annotation item (@JavascriptInterface, RUNTIME)
    an_off = D(); data += bytes([0x01]) + uleb(ctx.tidx(JSI)) + uleb(0)
    sections.append((0x2004, 1, an_off))
    align(data, 4); aset_off = D(); data += struct.pack('<II', 1, an_off)
    sections.append((0x1003, 1, aset_off))
    # annotations directories
    align(data, 4); ad_start = D(); ad_off = {}; ad_count = 0
    for cls, sup, flds, dm, vm, ann, *_ in CLASSES:
        if ann:
            align(data, 4); ad_off[cls] = D(); ad_count += 1
            items = sorted(ctx.midx(METH[m]) for m in ann)
            data += struct.pack('<IIII', 0, 0, len(items), 0) + b''.join(struct.pack('<II', mi, aset_off) for mi in items)
    if ad_count: sections.append((0x2006, ad_count, ad_start))
    # class data
    cd_start = D(); cd_off = {}
    for cls, sup, flds, dm, vm, ann, *rest in CLASSES:
        cd_off[cls] = D()
        sfl = sorted(ctx.fidx(FIELDS[f]) for f in (rest[0] if rest else []))
        fl = sorted(ctx.fidx(FIELDS[f]) for f in flds)
        dmi = sorted((ctx.midx(METH[m]), m) for m in dm)
        vmi = sorted((ctx.midx(METH[m]), m) for m in vm)
        data += uleb(len(sfl)) + uleb(len(fl)) + uleb(len(dmi)) + uleb(len(vmi))
        prev = 0
        for f in sfl: data += uleb(f - prev) + uleb(0x9); prev = f   # public static
        prev = 0
        for f in fl: data += uleb(f - prev) + uleb(0x1); prev = f
        for group, flag_fn in ((dmi, lambda m: 0x10001 if METH[m][1] == '<init>' else (0x9 if m in STATIC else 0x1)), (vmi, lambda m: 0x1)):
            prev = 0
            for mi, m in group: data += uleb(mi - prev) + uleb(flag_fn(m)) + uleb(code_off[m]); prev = mi
    sections.append((0x2000, n_cls, cd_start))
    # map list
    align(data, 4); map_off = D()
    head = [(0x0000, 1, 0), (0x0001, n_str, o_str), (0x0002, n_typ, o_typ), (0x0003, n_pro, o_pro), (0x0004, n_fld, o_fld), (0x0005, n_met, o_met), (0x0006, n_cls, o_cls)]
    allsec = head + sorted(sections, key=lambda x: x[2]) + [(0x1000, 1, map_off)]
    data += struct.pack('<I', len(allsec)) + b''.join(struct.pack('<HHII', t, 0, c, o) for t, c, o in allsec)
    # id tables
    ids = bytearray()
    ids += b''.join(struct.pack('<I', o) for o in sd_off)
    ids += b''.join(struct.pack('<I', ctx.sidx(t)) for t in ctx.types)
    for r, p in ctx.protos: ids += struct.pack('<III', ctx.sidx(shorty(r, p)), ctx.tidx(r), tl_off.get(p, 0) if p else 0)
    for c, n, t in ctx.fields: ids += struct.pack('<HHI', ctx.tidx(c), ctx.tidx(t), ctx.sidx(n))
    for c, n, r, p in ctx.methods: ids += struct.pack('<HHI', ctx.tidx(c), ctx.pmap[(r, p)], ctx.sidx(n))
    for cls, sup, flds, dm, vm, ann, *_ in CLASSES:
        ids += struct.pack('<IIIIIIII', ctx.tidx(cls), 0x1, ctx.tidx(sup), 0, 0xFFFFFFFF, ad_off.get(cls, 0), cd_off[cls], 0)
    assert 0x70 + len(ids) == data_off
    file_size = data_off + len(data)
    header = bytearray(b'dex\n035\0' + b'\0' * 24)
    header += struct.pack('<IIIIIIII', file_size, 0x70, 0x12345678, 0, 0, map_off, n_str, o_str)
    header += struct.pack('<IIIIIIIIIIII', n_typ, o_typ, n_pro, o_pro, n_fld, o_fld, n_met, o_met, n_cls, o_cls, len(data), data_off)
    dex = bytearray(header + ids + data)
    dex[12:32] = hashlib.sha1(dex[32:]).digest()
    dex[8:12] = struct.pack('<I', zlib.adler32(bytes(dex[12:])) & 0xFFFFFFFF)
    return bytes(dex)

# ───────────────────────────── String pool / AXML / ARSC ─────────────────────────────
def string_pool(strings):
    offs, body = [], bytearray()
    for x in strings:
        offs.append(len(body)); u = x.encode('utf-16-le')
        body += struct.pack('<H', len(u) // 2) + u + b'\0\0'
    align(body, 4)
    hdr = 28; start = hdr + 4 * len(strings)
    chunk = struct.pack('<HHIIIIII', 0x0001, hdr, start + len(body), len(strings), 0, 0, start, 0) + b''.join(struct.pack('<I', o) for o in offs) + body
    return chunk

ANDROID_NS = 'http://schemas.android.com/apk/res/android'
ATTR_IDS = {'label': 0x01010001, 'icon': 0x01010002, 'name': 0x01010003, 'exported': 0x01010010, 'configChanges': 0x0101001f,
            'minSdkVersion': 0x0101020c, 'versionCode': 0x0101021b, 'versionName': 0x0101021c, 'windowSoftInputMode': 0x0101022b,
            'targetSdkVersion': 0x01010270, 'allowBackup': 0x01010280, 'hardwareAccelerated': 0x010102d3}
T_REF, T_STR, T_DEC, T_HEX, T_BOOL = 0x01, 0x03, 0x10, 0x11, 0x12

def manifest_tree():
    A = lambda n, t, v: ('android', n, t, v)
    return ('manifest', [(None, 'package', T_STR, PKG), A('versionCode', T_DEC, VERSION_CODE), A('versionName', T_STR, VERSION_NAME)], [
        ('uses-sdk', [A('minSdkVersion', T_DEC, MIN_SDK), A('targetSdkVersion', T_DEC, TARGET_SDK)], []),
        ('uses-permission', [A('name', T_STR, 'android.permission.INTERNET')], []),
        ('application', [A('label', T_STR, 'Verbum'), A('icon', T_REF, 0x7f010000), A('allowBackup', T_BOOL, True), A('hardwareAccelerated', T_BOOL, True)], [
            ('activity', [A('name', T_STR, PKG + '.MainActivity'), A('exported', T_BOOL, True), A('configChanges', T_HEX, 0x1FB0), A('windowSoftInputMode', T_HEX, 0x10)], [
                ('intent-filter', [], [
                    ('action', [A('name', T_STR, 'android.intent.action.MAIN')], []),
                    ('category', [A('name', T_STR, 'android.intent.category.LAUNCHER')], []),
                ]),
            ]),
        ]),
    ])

def build_axml():
    tree = manifest_tree()
    attr_names, others = [], ['android', ANDROID_NS]
    def walk(node):
        tag, attrs, kids = node
        others.append(tag)
        for ns, n, t, v in attrs:
            (attr_names if ns else others).append(n)
            if t == T_STR: others.append(v)
        for k in kids: walk(k)
    walk(tree)
    res_attrs = sorted(set(attr_names), key=lambda n: ATTR_IDS[n])
    strings = res_attrs + [s for s in dict.fromkeys(others) if s not in res_attrs]
    si = {s: i for i, s in enumerate(strings)}
    out = bytearray()
    out += string_pool(strings)
    out += struct.pack('<HHI', 0x0180, 8, 8 + 4 * len(res_attrs)) + b''.join(struct.pack('<I', ATTR_IDS[n]) for n in res_attrs)
    out += struct.pack('<HHIIIII', 0x0100, 16, 24, 1, 0xFFFFFFFF, si['android'], si[ANDROID_NS])
    def emit(node, line=[1]):
        tag, attrs, kids = node
        attrs = sorted(attrs, key=lambda a: ATTR_IDS.get(a[1], 0) if a[0] else 0)
        body = bytearray()
        for ns, n, t, v in attrs:
            nsi = si[ANDROID_NS] if ns else 0xFFFFFFFF
            if t == T_STR: raw, data = si[v], si[v]
            elif t == T_BOOL: raw, data = 0xFFFFFFFF, 0xFFFFFFFF if v else 0
            else: raw, data = 0xFFFFFFFF, v
            body += struct.pack('<IIIHBBI', nsi, si[n], raw, 8, 0, t, data)
        line[0] += 1
        out.extend(struct.pack('<HHIIIIIHHHHHH', 0x0102, 16, 36 + len(body), line[0], 0xFFFFFFFF, 0xFFFFFFFF, si[tag], 20, 20, len(attrs), 0, 0, 0) + body)
        for k in kids: emit(k)
        out.extend(struct.pack('<HHIIIII', 0x0103, 16, 24, line[0], 0xFFFFFFFF, 0xFFFFFFFF, si[tag]))
    emit(tree)
    out += struct.pack('<HHIIIII', 0x0101, 16, 24, 1, 0xFFFFFFFF, si['android'], si[ANDROID_NS])
    return struct.pack('<HHI', 0x0003, 8, 8 + len(out)) + out

def build_arsc(icon_path='res/mipmap/ic_launcher.png'):
    gpool = string_pool([icon_path])
    tpool = string_pool(['mipmap'])
    kpool = string_pool(['ic_launcher'])
    spec = struct.pack('<HHIBBHI', 0x0202, 16, 16 + 4, 1, 0, 0, 1) + struct.pack('<I', 0)
    config = struct.pack('<I', 64) + b'\0' * 60
    entries_start = 20 + 64 + 4
    entry = struct.pack('<HHI', 8, 0, 0) + struct.pack('<HBBI', 8, 0, T_STR, 0)
    tchunk = struct.pack('<HHIBBHII', 0x0201, 20 + 64, entries_start + len(entry), 1, 0, 0, 1, entries_start) + config + struct.pack('<I', 0) + entry
    name = PKG.encode('utf-16-le').ljust(256, b'\0')
    pkg_hdr = 288
    type_off = pkg_hdr; key_off = pkg_hdr + len(tpool)
    body = tpool + kpool + spec + tchunk
    pkg = struct.pack('<HHII', 0x0200, pkg_hdr, pkg_hdr + len(body), 0x7f) + name + struct.pack('<IIIII', type_off, 1, key_off, 1, 0) + body
    assert len(pkg) == pkg_hdr + len(body)
    return struct.pack('<HHII', 0x0002, 12, 12 + len(gpool) + len(pkg), 1) + gpool + pkg

# ───────────────────────────── ZIP + v1 signing ─────────────────────────────
def load_or_make_key(path):
    from cryptography.hazmat.primitives import serialization, hashes
    from cryptography.hazmat.primitives.asymmetric import rsa
    from cryptography import x509
    from cryptography.x509.oid import NameOID
    if os.path.exists(path):
        pem = open(path, 'rb').read()
        key = serialization.load_pem_private_key(pem, None)
        cert = x509.load_pem_x509_certificate(pem[pem.index(b'-----BEGIN CERTIFICATE-----'):])
        return key, cert
    key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    name = x509.Name([x509.NameAttribute(NameOID.COMMON_NAME, 'Verbum'), x509.NameAttribute(NameOID.ORGANIZATION_NAME, 'Verbum personal build')])
    now = datetime.datetime(2026, 1, 1)
    cert = (x509.CertificateBuilder().subject_name(name).issuer_name(name).public_key(key.public_key()).serial_number(x509.random_serial_number())
            .not_valid_before(now).not_valid_after(now + datetime.timedelta(days=365 * 30)).sign(key, hashes.SHA256()))
    with open(path, 'wb') as f:
        f.write(key.private_bytes(serialization.Encoding.PEM, serialization.PrivateFormat.PKCS8, serialization.NoEncryption()))
        f.write(cert.public_bytes(serialization.Encoding.PEM))
    return key, cert

def mf_section(name, digest):
    line = f'Name: {name}'
    lines = [line[:70]] + [' ' + line[i:i + 69] for i in range(70, len(line), 69)]
    return ('\r\n'.join(lines) + f'\r\nSHA-256-Digest: {digest}\r\n\r\n').encode()

def sign_v1(entries, key, cert):
    from cryptography.hazmat.primitives import hashes, serialization
    from cryptography.hazmat.primitives.serialization import pkcs7
    mf = bytearray(b'Manifest-Version: 1.0\r\nCreated-By: Verbum APK builder\r\n\r\n')
    sf_entries = bytearray()
    for name, data, _ in entries:
        sec = mf_section(name, base64.b64encode(hashlib.sha256(data).digest()).decode())
        mf += sec
        sf_entries += mf_section(name, base64.b64encode(hashlib.sha256(sec).digest()).decode())
    sf = (b'Signature-Version: 1.0\r\nCreated-By: Verbum APK builder\r\nSHA-256-Digest-Manifest: ' + base64.b64encode(hashlib.sha256(bytes(mf)).digest()) + b'\r\n\r\n') + bytes(sf_entries)
    sig = pkcs7.PKCS7SignatureBuilder().set_data(sf).add_signer(cert, key, hashes.SHA256()).sign(serialization.Encoding.DER, [pkcs7.PKCS7Options.DetachedSignature, pkcs7.PKCS7Options.NoAttributes])
    return [('META-INF/MANIFEST.MF', bytes(mf), True), ('META-INF/VERBUM.SF', sf, True), ('META-INF/VERBUM.RSA', sig, True)]

def write_zip(path, entries):
    """entries: (name, data, compress). Stored entries are 4-byte aligned (zipalign-style)."""
    out = io.BytesIO(); central = []
    dt = (2026 - 1980) << 9 | 1 << 5 | 1, 0
    for name, data, compress in entries:
        nb = name.encode()
        crc = zlib.crc32(data) & 0xFFFFFFFF
        if compress:
            c = zlib.compressobj(9, zlib.DEFLATED, -15); comp = c.compress(data) + c.flush(); method = 8
        else:
            comp, method = data, 0
        off = out.tell()
        extra = b''
        if method == 0:
            pad = (-(off + 30 + len(nb))) % 4
            extra = b'\0' * pad
        out.write(struct.pack('<IHHHHHIIIHH', 0x04034b50, 20, 0x0800 if method == 8 else 0, method, dt[1], dt[0], crc, len(comp), len(data), len(nb), len(extra)) + nb + extra + comp)
        central.append(struct.pack('<IHHHHHHIIIHHHHHII', 0x02014b50, 20, 20, 0x0800 if method == 8 else 0, method, dt[1], dt[0], crc, len(comp), len(data), len(nb), 0, 0, 0, 0, 0, off) + nb)
    cd_off = out.tell(); cd = b''.join(central); out.write(cd)
    out.write(struct.pack('<IHHHHIIH', 0x06054b50, 0, 0, len(entries), len(entries), len(cd), cd_off, 0))
    open(path, 'wb').write(out.getvalue())

def main():
    html, icon, out = sys.argv[1], sys.argv[2], sys.argv[3]
    keypath = sys.argv[4] if len(sys.argv) > 4 else os.path.join(os.path.dirname(os.path.abspath(__file__)), 'verbum-release-key.pem')
    # In CI a missing key must never silently create a new one: updates would no longer install over the app.
    if os.environ.get('VERBUM_REQUIRE_KEY') and not os.path.exists(keypath):
        sys.exit('Signing key not found: ' + keypath)
    key, cert = load_or_make_key(keypath)
    entries = [
        ('AndroidManifest.xml', build_axml(), True),
        ('classes.dex', build_dex(), True),
        ('resources.arsc', build_arsc(), False),
        ('res/mipmap/ic_launcher.png', open(icon, 'rb').read(), False),
        ('assets/index.html', open(html, 'rb').read(), True),
    ]
    entries += sign_v1(entries, key, cert)
    write_zip(out, entries)
    print('APK written:', out, os.path.getsize(out), 'bytes')

if __name__ == '__main__':
    main()
