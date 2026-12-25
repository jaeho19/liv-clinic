"""홈 구역 제목에 쓰는 글자만 고운바탕에서 뽑아 public/fonts/gowun-batang-home.woff2 를 만든다.
한국어 제목 문구를 바꾸면 다시 실행한다(글자가 빠지면 src/__tests__/typography.test.ts 가 알려 준다).

글꼴: npm pack @expo-google-fonts/gowun-batang@0.4.1 을 풀어 나온 400Regular/GowunBatang_400Regular.ttf (SIL OFL 1.1)
사용(liv-clinic 폴더에서): python -I scripts/subset-heading-font.py <GowunBatang_400Regular.ttf>
필요: pip install fonttools brotli
"""
import json
import re
import sys

from fontTools import subset

keys = re.findall(r"^  '([\w.]+)',$", open('src/lib/homeHeadings.ts', encoding='utf-8').read(), re.M)
messages = json.load(open('src/messages/ko.json', encoding='utf-8'))
text = ''
for key in keys:
    node = messages
    for part in key.split('.'):
        node = node[part]
    text += node
# 제목에 숫자나 영문이 섞여도 같은 글꼴로 나오게 라틴 기본 글자를 함께 넣는다
chars = ''.join(sorted(set(text) | {chr(c) for c in range(0x20, 0x7F)}))
options = subset.Options(flavor='woff2', layout_features=['*'], notdef_outline=True)
font = subset.load_font(sys.argv[1], options)
missing = [c for c in chars if ord(c) not in font.getBestCmap()]
if missing:
    sys.exit(f'글꼴에 없는 글자: {missing}')
tool = subset.Subsetter(options)
tool.populate(text=chars)
tool.subset(font)
subset.save_font(font, 'public/fonts/gowun-batang-home.woff2', options)
body = json.dumps(chars, ensure_ascii=False)
open('src/lib/headingFontChars.ts', 'w', encoding='utf-8', newline='\n').write(
    '/** gowun-batang-home.woff2 에 들어 있는 글자. scripts/subset-heading-font.py 가 쓴다. */\n'
    f'export const HEADING_FONT_CHARS = {body};\n')
sys.stdout.buffer.write(f'제목 {len(keys)}개, 글자 {len(chars)}개\n'.encode())
