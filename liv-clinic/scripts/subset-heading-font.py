"""홈과 시술 페이지의 한국어 제목에 쓰는 글자만 고운바탕에서 뽑는다.
  public/fonts/gowun-batang-home.woff2       홈 구역 제목과 얼굴 지도 제목(src/lib/homeHeadings.ts)
  public/fonts/gowun-batang-treatment.woff2  시술 페이지 제목(src/lib/treatmentHeadings.ts) 가운데 위 파일에 없는 글자
한국어 제목 문구를 바꾸면 다시 실행한다(글자가 빠지면 src/__tests__/typography.test.ts 가 알려 준다).
글자가 그대로인 파일은 다시 만들지 않는다. 다시 만든 홈 파일은 globals.css 의 ?v= 도 바꾼다(시술 쪽은 이 스크립트가 바꾼다).

글꼴: npm pack @expo-google-fonts/gowun-batang@0.4.1 을 풀어 나온 400Regular/GowunBatang_400Regular.ttf (SIL OFL 1.1)
사용(liv-clinic 폴더에서): python -I scripts/subset-heading-font.py <GowunBatang_400Regular.ttf>
필요: pip install fonttools brotli
"""
import hashlib
import json
import re
import sys

from fontTools import subset

messages = json.load(open('src/messages/ko.json', encoding='utf-8'))
CHARS_FILE = 'src/lib/headingFontChars.ts'


def read(path):
    return open(path, encoding='utf-8').read()


def headings(path):
    text = ''
    for key in re.findall(r"^  '([\w.]+)',$", read(path), re.M):
        node = messages
        for part in key.split('.'):
            node = node[int(part)] if isinstance(node, list) else node[part]
        text += node
    return text


def build(chars, out):
    options = subset.Options(flavor='woff2', layout_features=['*'], notdef_outline=True)
    font = subset.load_font(sys.argv[1], options)
    missing = [c for c in chars if ord(c) not in font.getBestCmap()]
    if missing:
        sys.exit(f'글꼴에 없는 글자: {missing}')
    tool = subset.Subsetter(options)
    tool.populate(text=chars)
    tool.subset(font)
    subset.save_font(font, out, options)


# 제목에 숫자나 영문이 섞여도 같은 글꼴로 나오게 라틴 기본 글자를 홈 파일에 함께 넣는다
home_literals = re.search(r"HOME_HEADING_LITERALS = '([^']*)'", read('src/lib/homeHeadings.ts')).group(1)
home = ''.join(sorted(set(headings('src/lib/homeHeadings.ts')) | set(home_literals) | {chr(c) for c in range(0x20, 0x7F)}))
literals = re.search(r"TREATMENT_HEADING_LITERALS = '([^']*)'", read('src/lib/treatmentHeadings.ts')).group(1)
extra = ''.join(sorted(c for c in set(headings('src/lib/treatmentHeadings.ts') + literals) - set(home) if c.strip()))

before = read(CHARS_FILE)
if f'HEADING_FONT_CHARS = {json.dumps(home, ensure_ascii=False)};' not in before:
    build(home, 'public/fonts/gowun-batang-home.woff2')
if f'TREATMENT_FONT_CHARS = {json.dumps(extra, ensure_ascii=False)};' not in before:
    build(extra, 'public/fonts/gowun-batang-treatment.woff2')

open(CHARS_FILE, 'w', encoding='utf-8', newline='\n').write(
    '/** gowun-batang-home.woff2 에 들어 있는 글자. scripts/subset-heading-font.py 가 쓴다. */\n'
    f'export const HEADING_FONT_CHARS = {json.dumps(home, ensure_ascii=False)};\n'
    '/** gowun-batang-treatment.woff2 에 들어 있는 글자(홈 파일에 없는 것만) */\n'
    f'export const TREATMENT_FONT_CHARS = {json.dumps(extra, ensure_ascii=False)};\n')
open('src/styles/heading-treatment.css', 'w', encoding='utf-8', newline='\n').write(
    '/* 시술 페이지 제목의 고운바탕 — 홈 파일에 없는 글자만. scripts/subset-heading-font.py 가 쓰므로 손으로 고치지 않는다.\n'
    '   홈 글꼴과 같은 이름이라, 브라우저가 unicode-range 를 보고 이 글자가 화면에 있을 때만 받는다. */\n'
    "@font-face {\n  font-family: 'Gowun Batang Home';\n"
    f"  src: url('/fonts/gowun-batang-treatment.woff2?v={hashlib.sha256(extra.encode()).hexdigest()[:8]}') format('woff2');\n"
    '  font-weight: 400;\n  font-style: normal;\n  font-display: swap;\n'
    f"  unicode-range: {', '.join(f'U+{ord(c):X}' for c in extra)};\n}}\n")
sys.stdout.buffer.write(f'홈 {len(home)}자, 시술 {len(extra)}자\n'.encode())
