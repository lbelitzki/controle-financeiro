# Gera os ícones PNG do app (sem dependências externas).
# Uso: python3 ferramentas/gerar_icones.py
import os, struct, zlib

def png(path, w, h, px):
    raw = b''.join(b'\x00' + bytes(px[y * w * 4:(y + 1) * w * 4]) for y in range(h))
    def chunk(t, d):
        return struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d) & 0xffffffff)
    with open(path, 'wb') as f:
        f.write(b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 6, 0, 0, 0))
                + chunk(b'IDAT', zlib.compress(raw, 9)) + chunk(b'IEND', b''))

def desenhar(S, full_bleed=True):
    SS = 4  # supersampling
    N = S * SS
    out = bytearray(S * S * 4)
    top, bot = (0x0D, 0x5B, 0x7D), (0x06, 0x20, 0x2E)  # azul-petróleo da 045nafoto
    CLARO, CIANO, CHAO = [0xF2, 0xF7, 0xFA], [0x2D, 0xC6, 0xF0], [0x6F, 0x97, 0xAB]
    # barras (x0, x1, y0, cor) em fração do tamanho, dentro do círculo que o Android recorta
    barras = [(0.27, 0.38, 0.54, CLARO), (0.445, 0.555, 0.42, CLARO), (0.62, 0.73, 0.29, CIANO)]
    base = 0.70
    r = 0.035
    for y in range(S):
        for x in range(S):
            acc = [0, 0, 0]
            for sy in range(SS):
                for sx in range(SS):
                    fx = (x * SS + sx + .5) / N
                    fy = (y * SS + sy + .5) / N
                    t = fy
                    c = [top[i] * (1 - t) + bot[i] * t for i in range(3)]
                    for (x0, x1, y0, cor) in barras:
                        if x0 <= fx <= x1 and y0 <= fy <= base:
                            # cantos arredondados no topo
                            if fy < y0 + r and (fx < x0 + r or fx > x1 - r):
                                cx = x0 + r if fx < x0 + r else x1 - r
                                if (fx - cx) ** 2 + (fy - (y0 + r)) ** 2 > r * r:
                                    continue
                            c = cor
                    if 0.23 <= fx <= 0.77 and base + 0.035 <= fy <= base + 0.062:
                        c = CHAO
                    for i in range(3):
                        acc[i] += c[i]
            k = (y * S + x) * 4
            n = SS * SS
            out[k:k + 4] = bytes([round(acc[0] / n), round(acc[1] / n), round(acc[2] / n), 255])
    return out

aqui = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'icons')
os.makedirs(aqui, exist_ok=True)
for nome, s in [('icon-512.png', 512), ('icon-192.png', 192), ('apple-touch-icon.png', 180)]:
    png(os.path.join(aqui, nome), s, s, desenhar(s))
    print('ok', nome)
