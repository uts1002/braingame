// Codex 이미지 모델로 만들 그림 목록. tools/gen-images.mjs 가 읽는다.
export const ICON_STYLE =
  'Flat illustration, friendly and very easy to recognize for elderly people, thick dark brown outline (#5a3a1a) around the entire object, ' +
  'soft warm natural colors, simple soft shading, ONE single object centered and filling about 75% of a square frame, ' +
  'pure solid white (#FFFFFF) background, no text, no letters, no numbers, no background shadow, no extra objects.';

export const ROOM_STYLE =
  'Tall portrait illustration, 2:3 ratio, of a cozy Korean apartment room seen straight from the front like a stage, ' +
  'warm flat illustration style with thick dark brown outlines and soft warm colors. Furniture pieces are big, clearly separated ' +
  'and spread evenly over the whole picture (top, middle, bottom, left and right) with clearly visible empty top surfaces. ' +
  'Absolutely no small items lying on any surface, no people, no animals, no text, no clutter, no clocks with numbers.';

const icon = (file, what) => ({ file, kind: 'icon', prompt: `${what}. ${ICON_STYLE}` });

export const BATCHES = [
  [
    { file: 'room-living', kind: 'room', prompt: `${ROOM_STYLE} LIVING ROOM containing exactly these 8 clearly separate pieces: a tall bookshelf at upper left, a window with a wide empty windowsill at upper center, a tall potted plant at upper right, a long sofa at middle left, a TV on a low TV cabinet at middle right, a low wooden coffee table at lower center, a shoe cabinet beside the front door at lower left, an armchair at lower right.` },
    { file: 'room-kitchen', kind: 'room', prompt: `${ROOM_STYLE} KITCHEN containing exactly these 8 clearly separate pieces: a wall cupboard at upper left, a window with a wide empty windowsill at upper center, a tall refrigerator at upper right, a sink counter at middle left, a microwave on a small cabinet at middle right, a dining table with two chairs at lower center, a rice cooker on a small side shelf at lower left, a trash bin at lower right.` },
    { file: 'room-bedroom', kind: 'room', prompt: `${ROOM_STYLE} BEDROOM containing exactly these 8 clearly separate pieces: a wardrobe at upper left, a window with a wide empty windowsill at upper center, a coat rack with one coat at upper right, a bed with a pillow at middle left, a dresser with a mirror at middle right, a bedside table with a lamp at lower center, a small desk with chair at lower left, a laundry basket at lower right.` },
  ],
  [
    icon('obj-key', 'a brass house key with a round head'),
    icon('obj-glasses', 'a pair of reading eyeglasses with brown frames, folded, front view'),
    icon('obj-phone', 'a modern smartphone with a blank dark screen'),
    icon('obj-wallet', 'a brown leather folding wallet'),
    icon('obj-medicine', 'a small white pill bottle with an orange cap and a few pills beside it'),
    icon('obj-watch', 'a classic wristwatch with leather strap, plain face without numbers'),
    icon('obj-cap', 'a navy blue baseball cap'),
    icon('obj-umbrella', 'a closed folding umbrella, dark green'),
  ],
  [
    icon('obj-notebook', 'a small red pocket notebook with a pen clipped to it'),
    icon('obj-remote', 'a TV remote control with colorful round buttons'),
    icon('obj-stamp', 'a traditional Korean name seal stamp (dojang) made of wood with a red ink pad'),
    icon('obj-flashlight', 'a yellow handheld flashlight'),
    icon('spd-apple', 'a bright red apple with one green leaf'),
    icon('spd-banana', 'a single bright yellow banana, curved'),
    icon('spd-star', 'a bold golden yellow five-pointed star'),
  ],
  [
    icon('g-apple', 'a red apple'), icon('g-banana', 'a bunch of bananas'), icon('g-milk', 'a white milk carton without any text'),
    icon('g-bread', 'a loaf of sliced white bread'), icon('g-egg', 'three brown eggs'), icon('g-carrot', 'two orange carrots with leaves'),
    icon('g-mackerel', 'a whole mackerel fish'), icon('g-tofu', 'a block of white tofu'),
  ],
  [
    icon('g-grape', 'a bunch of purple grapes'), icon('g-watermelon', 'a whole round watermelon'), icon('g-strawberry', 'three strawberries'),
    icon('g-potato', 'three potatoes'), icon('g-onion', 'two yellow onions'), icon('g-greenonion', 'a bundle of Korean green onions (daepa)'),
    icon('g-cucumber', 'two green cucumbers'), icon('g-tomato', 'two red tomatoes'),
  ],
  [
    icon('g-tangerine', 'three tangerines'), icon('g-pear', 'a large round Korean pear (golden brown)'), icon('g-sweetpotato', 'two purple sweet potatoes'),
    icon('g-corn', 'two ears of corn'), icon('g-mushroom', 'a few shiitake mushrooms'), icon('g-spinach', 'a bundle of fresh spinach'),
    icon('g-sprouts', 'a bowl of soybean sprouts'), icon('g-melon', 'two yellow Korean oriental melons (chamoe) with white stripes'),
  ],
  [
    icon('g-peach', 'two pink peaches'), icon('g-ricecake', 'a plate of white Korean rice cakes (garaetteok)'), icon('g-ramen', 'a pack of instant noodles shown as a bowl of ramen'),
    icon('g-rice', 'a bag of rice with grains, no text'), icon('g-seaweed', 'a stack of dried laver seaweed sheets (gim)'), icon('g-tissue', 'a roll of toilet paper'),
    icon('g-soap', 'a bar of soap with bubbles'), icon('g-toothbrush', 'a toothbrush with toothpaste on it'),
  ],
  [
    icon('g-battery', 'two AA batteries'), icon('g-socks', 'a pair of gray socks'), icon('g-gloves', 'a pair of knitted red gloves'),
    icon('g-chicken', 'a whole raw chicken'),
  ],
  [
    // 게임 목록 타일·생활 습관 아이콘
    icon('tile-speed', 'two playing cards side by side, the left one face down with a green diamond pattern back, the right one face up showing a red apple'),
    icon('tile-words', 'a woven shopping basket filled with an apple, a carrot, a milk carton and a loaf of bread'),
    icon('tile-sequence', 'a 3 by 3 grid of rounded square buttons, beige, with three of them glowing warm yellow'),
    icon('tile-cards', 'a small stack of index cards with a red push pin and a check mark on the top card'),
    icon('h-walk', 'a pair of comfortable walking sneakers'),
    icon('h-talk', 'two speech bubbles overlapping, one green and one orange, no text inside'),
    icon('h-sleep', 'a fluffy white pillow with a yellow crescent moon above it'),
    icon('h-food', 'a bowl of fresh salad with vegetables, tofu and a piece of grilled fish'),
  ],
  [
    // 누적 점수 성장 단계 (모두 같은 흙더미 위, 같은 시점)
    icon('lv-1', 'a big round mound of brown soil with only one very tiny curled light-green shoot barely poking out of the top, the shoot is much smaller than the soil'),
    icon('lv-2', 'a small seedling with two round leaves on a small mound of brown soil'),
    icon('lv-3', 'a young sapling with a thin trunk and a few leaves on a small mound of brown soil'),
    icon('lv-4', 'a small healthy tree with a round green crown on a small mound of brown soil'),
    icon('lv-5', 'a big leafy tree with a thick trunk and a full green crown with a few red fruits on a mound of soil'),
    icon('lv-6', 'three trees of different sizes together forming a small lush forest on a grassy mound'),
  ],
];
