// 그림은 Codex 이미지 모델로 만든 img/*.webp (프롬프트: tools/image-prompts.mjs)
export const imgSrc = name => `img/${name}.webp`;

// 장보기 기억 — 장바구니 물건
export const GROCERY = [
  ['g-apple', '사과'], ['g-banana', '바나나'], ['g-milk', '우유'], ['g-bread', '식빵'], ['g-egg', '달걀'],
  ['g-carrot', '당근'], ['g-mackerel', '고등어'], ['g-tofu', '두부'], ['g-grape', '포도'], ['g-watermelon', '수박'],
  ['g-strawberry', '딸기'], ['g-potato', '감자'], ['g-onion', '양파'], ['g-greenonion', '대파'], ['g-cucumber', '오이'],
  ['g-tomato', '토마토'], ['g-tangerine', '귤'], ['g-pear', '배'], ['g-sweetpotato', '고구마'], ['g-corn', '옥수수'],
  ['g-mushroom', '표고버섯'], ['g-spinach', '시금치'], ['g-sprouts', '콩나물'], ['g-melon', '참외'], ['g-peach', '복숭아'],
  ['g-ricecake', '가래떡'], ['g-ramen', '라면'], ['g-rice', '쌀'], ['g-seaweed', '김'], ['g-tissue', '휴지'],
  ['g-soap', '비누'], ['g-toothbrush', '칫솔'], ['g-battery', '건전지'], ['g-socks', '양말'], ['g-gloves', '장갑'],
  ['g-chicken', '닭'],
].map(([img, n], id) => ({ id, img, n }));

// 물건 어디 뒀더라 — 자주 잃어버리는 물건
export const BELONGINGS = [
  ['obj-key', '열쇠'], ['obj-glasses', '안경'], ['obj-phone', '휴대폰'], ['obj-wallet', '지갑'],
  ['obj-medicine', '약통'], ['obj-watch', '손목시계'], ['obj-cap', '모자'], ['obj-umbrella', '우산'],
  ['obj-notebook', '수첩'], ['obj-remote', '리모컨'], ['obj-stamp', '도장'], ['obj-flashlight', '손전등'],
].map(([img, n], id) => ({ id, img, n }));

// 방 그림과 물건 놓는 자리 (x, y = 그림 안 위치 %, 그림을 보고 직접 잰 값)
export const ROOMS = [
  {
    id: 'living', name: '거실', img: 'room-living',
    spots: [
      ['책장', 14.5, 24], ['창가', 54, 27], ['화분', 90, 34], ['소파', 31, 49.5],
      ['텔레비전', 72, 57], ['신발장', 28, 67], ['안락의자', 85, 76], ['탁자', 55, 82.5],
    ],
  },
  {
    id: 'kitchen', name: '부엌', img: 'room-kitchen',
    spots: [
      ['찬장', 14.5, 19], ['창가', 51, 26], ['냉장고', 87, 21.5], ['싱크대', 53, 45],
      ['전자레인지', 82, 49], ['밥솥 선반', 12, 85], ['식탁', 51, 75], ['쓰레기통', 90, 84],
    ],
  },
  {
    id: 'bedroom', name: '침실', img: 'room-bedroom',
    spots: [
      ['옷장', 17, 23], ['창가', 55.5, 26], ['옷걸이', 88, 20], ['침대', 28, 57],
      ['서랍장', 77, 60.5], ['책상', 35, 73], ['협탁', 55, 88.5], ['빨래통', 84.5, 85],
    ],
  },
].map(r => ({ ...r, spots: r.spots.map(([n, x, y], id) => ({ id, n, x, y })) }));

// 순간 포착
export const SPEED = {
  center: [{ img: 'spd-apple', n: '사과' }, { img: 'spd-banana', n: '바나나' }],
  star: 'spd-star',
};

// 오프라인 저장용 전체 그림 목록 (서비스워커가 읽음)
export const ALL_IMAGES = [
  ...GROCERY.map(g => g.img), ...BELONGINGS.map(b => b.img), ...ROOMS.map(r => r.img),
  SPEED.star, ...SPEED.center.map(c => c.img),
  'tile-speed', 'tile-words', 'tile-sequence', 'tile-cards', 'h-walk', 'h-talk', 'h-sleep', 'h-food',
  'lv-1', 'lv-2', 'lv-3', 'lv-4', 'lv-5', 'lv-6',
];
