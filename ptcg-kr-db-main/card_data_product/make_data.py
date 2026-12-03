import json
import re
import sys
import os
import glob

# ==========================================
# 기본 설정
# ==========================================

REPO = sys.argv[1] if len(sys.argv) > 1 else r'C:\Users\user\Downloads\ptcg-kr-db-main'
OUT = sys.argv[2] if len(sys.argv) > 2 else 'data.js'

PACK_DIR = os.path.join(REPO, 'card_data_product', 'pack')

# 카드 타입별 색상
COLOR = {
    '풀': '#2f9e6b',
    '불꽃': '#d9553b',
    '물': '#3d7bd9',
    '번개': '#e0a526',
    '초': '#8a5bd9',
    '격투': '#b9824a',
    '악': '#4a4f7a',
    '강철': '#7a8aa0',
    '드래곤': '#b08a2e',
    '페어리': '#d96aa7',
    '무색': '#8a8fa8'
}

# 등급 예시
GRADES = ['10', '9', '9', '8', '8', '7', '9', '6']

# 이미지 주소 변경
OLD = 'https://cards.image.pokemonkorea.co.kr/'
NEW = 'https://pokemoncard.co.kr/public-assets/home/data/cards.image_www/'


def new_url(u):
    """기존 이미지 주소를 공식 사이트의 webp 주소로 변경"""
    if u.startswith(OLD):
        u = NEW + u[len(OLD):]
        u = re.sub(r'\.(jpg|jpeg|png)(?=\?|$)', '.webp', u)
    return u


# ==========================================
# 시리즈 및 팩 JSON 자동 탐색
# ==========================================

if not os.path.isdir(PACK_DIR):
    raise FileNotFoundError(f'팩 폴더를 찾을 수 없습니다: {PACK_DIR}')

SERIES_LIST = sorted([
    d for d in os.listdir(PACK_DIR)
    if os.path.isdir(os.path.join(PACK_DIR, d))
])

print(f'발견된 시리즈: {len(SERIES_LIST)}개')
print('시리즈 목록:', SERIES_LIST)

packs = []

# ==========================================
# 시리즈별 팩 읽기
# ==========================================

for series in SERIES_LIST:

    series_path = os.path.join(PACK_DIR, series)

    json_files = sorted(
        glob.glob(os.path.join(series_path, '*.json'))
    )

    print(f'\n[{series}] 팩 {len(json_files)}개 발견')

    for path in json_files:

        code = os.path.splitext(os.path.basename(path))[0]

        try:
            with open(path, 'r', encoding='utf-8') as f:
                data = json.load(f)

            if not data:
                print(f'건너뜀: {series}/{code} (데이터 없음)')
                continue

            pn = data[0]['prodName']

            found = re.search(r'「(.+?)」', pn)

            name = (
                found.group(1)
                if found
                else pn.split(' ', 2)[-1]
            )

            cards = []

            for i, c in enumerate(data):

                t = (c.get('type') or '').strip('()')

                # 시연용 보유 여부
                owned = 1 if (i * 7 + 3) % 5 < 2 else 0

                # 공격 정보
                atk = ' / '.join(
                    a['name'] + (
                        f" {a['damage']}"
                        if a.get('damage') else ''
                    )
                    for a in c.get('attacks', [])
                )

                card = {
                    'name': c.get('name', ''),
                    'no': c.get('number', ''),
                    'sub': '·'.join(
                        [c.get('supertype', '')]
                        + c.get('subtypes', [])
                    ),
                    'type': t or '-',
                    'hp': c.get('hp') or '-',
                    'rarity': c.get('rarity') or '-',
                    'reg': c.get('regulationMark') or '-',
                    'artist': c.get('artist') or '-',
                    'atk': atk or '-',
                    'img': new_url(c.get('cardImgURL', '')),
                    'alt': c.get('cardImgURL', ''),
                    'page': c.get('cardPageURL', ''),
                    'color': COLOR.get(t, '#6b7194'),
                    'owned': owned,
                    'grade': GRADES[i % 8] if owned else '',
                    'auth': (
                        ('가품 의심' if i % 13 == 5 else '양호')
                        if owned else ''
                    )
                }

                cards.append(card)

            packs.append({
                'series': series,
                'name': name,
                'code': code,
                'full': pn,
                'cards': cards
            })

            print(f'  {code} {name}: {len(cards)}장')

        except Exception as e:
            print(f'  오류: {series}/{code} -> {e}')


# ==========================================
# data.js 생성
# ==========================================

with open(OUT, 'w', encoding='utf-8') as f:
    f.write(
        'window.PACKS = ' +
        json.dumps(
            packs,
            ensure_ascii=False,
            separators=(',', ':')
        ) +
        ';\n'
    )


# ==========================================
# 완료 메시지
# ==========================================

total_cards = sum(len(p['cards']) for p in packs)

print('\n================================')
print('데이터 생성 완료!')
print(f'시리즈: {len(SERIES_LIST)}개')
print(f'팩: {len(packs)}개')
print(f'카드: {total_cards}장')
print(f'출력 파일: {OUT}')
print('================================')