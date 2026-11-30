# Lê o certificado da assinatura v2 de um APK e imprime o SHA-256 (o keytool não lê a v2).
# Uso: python3 cert-apk.py giro.apk
# Compare com: keytool -list -v -keystore android/app/giro-debug.keystore -storepass giro-debug -alias giro
import hashlib, struct, sys
b = open(sys.argv[1], 'rb').read()
eocd = b.rfind(b'PK\x05\x06')
cd_off = struct.unpack('<I', b[eocd + 16:eocd + 20])[0]
assert b[cd_off - 16:cd_off] == b'APK Sig Block 42', 'sem APK Signing Block'
size = struct.unpack('<Q', b[cd_off - 24:cd_off - 16])[0]
pos, fim = cd_off - size - 8 + 8, cd_off - 24
while pos < fim:
    n, ident = struct.unpack('<QI', b[pos:pos + 12])
    val = b[pos + 12:pos + 8 + n]
    if ident == 0x7109871a:  # assinatura v2
        lp = lambda d, o: (struct.unpack('<I', d[o:o + 4])[0], o + 4)
        _, o = lp(val, 0); _, o = lp(val, o)            # lista de signers, primeiro signer
        sd_len, o = lp(val, o); sd = val[o:o + sd_len]  # signed data
        dg_len, p = lp(sd, 0); p += dg_len               # pula digests
        _, p = lp(sd, p); c_len, p = lp(sd, p)          # lista de certificados, primeiro
        cert = sd[p:p + c_len]
        print(':'.join(f'{x:02X}' for x in hashlib.sha256(cert).digest()))
        break
    pos += 8 + n
