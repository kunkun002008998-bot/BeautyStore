# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: store-ui.spec.js >> STORE UI - Kiểm thử giao diện cửa hàng >> TC_UI_09 - Mở giỏ hàng
- Location: tests\store-ui.spec.js:105:5

# Error details

```
TimeoutError: locator.click: Timeout 10000ms exceeded.
Call log:
  - waiting for locator('#cartBtn')
    - locator resolved to <button id="cartBtn" type="button" class="hidden">…</button>
  - attempting click action
    2 × waiting for element to be visible, enabled and stable
      - element is not visible
    - retrying click action
    - waiting 20ms
    2 × waiting for element to be visible, enabled and stable
      - element is not visible
    - retrying click action
      - waiting 100ms
    19 × waiting for element to be visible, enabled and stable
       - element is not visible
     - retrying click action
       - waiting 500ms

```

# Page snapshot

```yaml
- generic [active] [ref=e1]:
  - generic [ref=e2]: BEAUTY DISCOVERY STARTS HERE · MIỄN PHÍ VẬN CHUYỂN CHO ĐƠN TỪ 499.000₫
  - banner [ref=e3]:
    - link "MAKEUPSTORE BEAUTY" [ref=e4] [cursor=pointer]:
      - /url: ""
      - text: MAKEUPSTORE
      - generic [ref=e5]: BEAUTY
    - navigation [ref=e6]:
      - link "Hàng mới" [ref=e7] [cursor=pointer]:
        - /url: "#new"
      - link "Trang điểm" [ref=e8] [cursor=pointer]:
        - /url: "#products"
      - link "Chăm sóc da" [ref=e9] [cursor=pointer]:
        - /url: "#products"
      - link "Thương hiệu" [ref=e10] [cursor=pointer]:
        - /url: "#brands"
    - generic [ref=e11]:
      - button "Tìm kiếm" [ref=e12] [cursor=pointer]: ⌕
      - button "Tài khoản" [ref=e13] [cursor=pointer]
  - main [ref=e14]:
    - generic [ref=e15]:
      - generic [ref=e16]:
        - paragraph [ref=e17]: THE BEAUTY EDIT · 2026
        - heading [level=1] [ref=e18]:
          - text: Find your
          - emphasis [ref=e19]: beauty ritual.
        - paragraph [ref=e20]: Khám phá những sản phẩm làm đẹp được tuyển chọn dành riêng cho bạn.
        - link "KHÁM PHÁ NGAY" [ref=e21] [cursor=pointer]:
          - /url: "#products"
      - img "Beauty skincare collection" [ref=e23]
    - generic [ref=e24]:
      - generic [ref=e25]: ✦ Sản phẩm chính hãng
      - generic [ref=e26]: ✦ Tư vấn làm đẹp cùng AI
      - generic [ref=e27]: ✦ Thanh toán COD & QR MoMo
      - generic [ref=e28]: ✦ Giao hàng toàn quốc
    - generic [ref=e29]:
      - generic [ref=e30]:
        - paragraph [ref=e31]: YOUR ROUTINE, REFINED
        - heading [level=2] [ref=e32]:
          - text: Little things.
          - emphasis [ref=e33]: Big glow.
        - paragraph [ref=e34]: Chăm sóc bản thân bắt đầu từ những lựa chọn phù hợp.
        - link "MUA SẮM NGAY ↗" [ref=e35] [cursor=pointer]:
          - /url: "#products"
      - img "Skincare collection" [ref=e36]
    - generic [ref=e37]:
      - paragraph [ref=e38]: BRANDS TO LOVE
      - generic [ref=e39]:
        - generic [ref=e40]: Beauty of Joseon
        - generic [ref=e41]: CeraVe
        - generic [ref=e42]: Cetaphil
        - generic [ref=e43]: COSRX
        - generic [ref=e44]: La Roche-Posay
        - generic [ref=e45]: Laneige
        - generic [ref=e46]: Maybelline
        - generic [ref=e47]: Neutrogena
    - generic [ref=e48]:
      - generic [ref=e49]:
        - generic [ref=e50]:
          - paragraph [ref=e51]: THE BEAUTY CABINET
          - heading "Shop all beauty" [level=2] [ref=e52]
        - generic [ref=e53]: Hiển thị 24 sản phẩm
      - generic [ref=e54]:
        - textbox "Tìm kiếm sản phẩm..." [ref=e55]
        - combobox [ref=e56]:
          - option "Tất cả danh mục" [selected]
          - option "Chăm sóc cơ thể"
          - option "Chăm sóc da"
          - option "Chăm sóc môi"
          - option "Chăm sóc tóc"
          - option "Nước hoa"
          - option "Trang điểm"
        - combobox [ref=e57]:
          - option "Tất cả thương hiệu" [selected]
          - option "Beauty of Joseon"
          - option "CeraVe"
          - option "Cetaphil"
          - option "COSRX"
          - option "La Roche-Posay"
          - option "Laneige"
          - option "Maybelline"
          - option "Neutrogena"
          - option "Romand"
          - option "SKIN1004"
          - option "The Ordinary"
        - combobox [ref=e58]:
          - option "Nổi bật" [selected]
          - option "Giá tăng dần"
          - option "Giá giảm dần"
      - generic [ref=e59]:
        - article [ref=e60] [cursor=pointer]:
          - generic [ref=e61]:
            - img "SuperStay Matte Ink Liquid Lipstick" [ref=e62]
            - generic [ref=e63]: BEAUTY PICK
          - generic [ref=e64]: Maybelline
          - heading "SuperStay Matte Ink Liquid Lipstick" [level=3] [ref=e65]
          - generic [ref=e66]: 230.000 ₫
        - article [ref=e67] [cursor=pointer]:
          - generic [ref=e68]:
            - img "Lash Sensational Sky High Mascara" [ref=e69]
            - generic [ref=e70]: BEAUTY PICK
          - generic [ref=e71]: Maybelline
          - heading "Lash Sensational Sky High Mascara" [level=3] [ref=e72]
          - generic [ref=e73]: 260.000 ₫
        - article [ref=e74] [cursor=pointer]:
          - generic [ref=e75]:
            - img "Instant Age Rewind Eraser Concealer" [ref=e76]
            - generic [ref=e77]: BEAUTY PICK
          - generic [ref=e78]: Maybelline
          - heading "Instant Age Rewind Eraser Concealer" [level=3] [ref=e79]
          - generic [ref=e80]: 220.000 ₫
        - article [ref=e81] [cursor=pointer]:
          - generic [ref=e82]:
            - img "Fit Me Dewy + Smooth Foundation" [ref=e83]
            - generic [ref=e84]: BEAUTY PICK
          - generic [ref=e85]: Maybelline
          - heading "Fit Me Dewy + Smooth Foundation" [level=3] [ref=e86]
          - generic [ref=e87]: 250.000 ₫
        - article [ref=e88] [cursor=pointer]:
          - generic [ref=e89]:
            - img "Fit Me Matte + Poreless Foundation" [ref=e90]
            - generic [ref=e91]: BEAUTY PICK
          - generic [ref=e92]: Maybelline
          - heading "Fit Me Matte + Poreless Foundation" [level=3] [ref=e93]
          - generic [ref=e94]: 250.000 ₫
        - article [ref=e95] [cursor=pointer]:
          - generic [ref=e96]:
            - img "Bright Healthy Radiance Brightening Day Protection Cream SPF15" [ref=e97]
            - generic [ref=e98]: BEAUTY PICK
          - generic [ref=e99]: Cetaphil
          - heading "Bright Healthy Radiance Brightening Day Protection Cream SPF15" [level=3] [ref=e100]
          - generic [ref=e101]: 390.000 ₫
        - article [ref=e102] [cursor=pointer]:
          - generic [ref=e103]:
            - img "Moisturizing Lotion" [ref=e104]
            - generic [ref=e105]: BEAUTY PICK
          - generic [ref=e106]: Cetaphil
          - heading "Moisturizing Lotion" [level=3] [ref=e107]
          - generic [ref=e108]: 320.000 ₫
        - article [ref=e109] [cursor=pointer]:
          - generic [ref=e110]:
            - img "Moisturizing Cream" [ref=e111]
            - generic [ref=e112]: BEAUTY PICK
          - generic [ref=e113]: Cetaphil
          - heading "Moisturizing Cream" [level=3] [ref=e114]
          - generic [ref=e115]: 350.000 ₫
        - article [ref=e116] [cursor=pointer]:
          - generic [ref=e117]:
            - img "Daily Facial Cleanser" [ref=e118]
            - generic [ref=e119]: BEAUTY PICK
          - generic [ref=e120]: Cetaphil
          - heading "Daily Facial Cleanser" [level=3] [ref=e121]
          - generic [ref=e122]: 280.000 ₫
        - article [ref=e123] [cursor=pointer]:
          - generic [ref=e124]:
            - img "Gentle Skin Cleanser" [ref=e125]
            - generic [ref=e126]: BEAUTY PICK
          - generic [ref=e127]: Cetaphil
          - heading "Gentle Skin Cleanser" [level=3] [ref=e128]
          - generic [ref=e129]: 265.000 ₫
        - article [ref=e130] [cursor=pointer]:
          - generic [ref=e131]:
            - img "Water Bank Blue Hyaluronic Cream Moisturizer" [ref=e132]
            - generic [ref=e133]: BEAUTY PICK
          - generic [ref=e134]: Laneige
          - heading "Water Bank Blue Hyaluronic Cream Moisturizer" [level=3] [ref=e135]
          - generic [ref=e136]: 690.000 ₫
        - article [ref=e137] [cursor=pointer]:
          - generic [ref=e138]:
            - img "Water Sleeping Mask" [ref=e139]
            - generic [ref=e140]: BEAUTY PICK
          - generic [ref=e141]: Laneige
          - heading "Water Sleeping Mask" [level=3] [ref=e142]
          - generic [ref=e143]: 520.000 ₫
        - article [ref=e144] [cursor=pointer]:
          - generic [ref=e145]:
            - img "Lip Glowy Balm - Berry" [ref=e146]
            - generic [ref=e147]: BEAUTY PICK
          - generic [ref=e148]: Laneige
          - heading "Lip Glowy Balm - Berry" [level=3] [ref=e149]
          - generic [ref=e150]: 280.000 ₫
        - article [ref=e151] [cursor=pointer]:
          - generic [ref=e152]:
            - img "Lip Sleeping Mask - Gummy Bear" [ref=e153]
            - generic [ref=e154]: BEAUTY PICK
          - generic [ref=e155]: Laneige
          - heading "Lip Sleeping Mask - Gummy Bear" [level=3] [ref=e156]
          - generic [ref=e157]: 350.000 ₫
        - article [ref=e158] [cursor=pointer]:
          - generic [ref=e159]:
            - img "Lip Sleeping Mask - Berry" [ref=e160]
            - generic [ref=e161]: BEAUTY PICK
          - generic [ref=e162]: Laneige
          - heading "Lip Sleeping Mask - Berry" [level=3] [ref=e163]
          - generic [ref=e164]: 350.000 ₫
        - article [ref=e165] [cursor=pointer]:
          - generic [ref=e166]:
            - img "Juicy Lasting Tint - Pomelo Skin" [ref=e167]
            - generic [ref=e168]: BEAUTY PICK
          - generic [ref=e169]: Romand
          - heading "Juicy Lasting Tint - Pomelo Skin" [level=3] [ref=e170]
          - generic [ref=e171]: 175.000 ₫
        - article [ref=e172] [cursor=pointer]:
          - generic [ref=e173]:
            - img "Juicy Lasting Tint - Bare Grape" [ref=e174]
            - generic [ref=e175]: BEAUTY PICK
          - generic [ref=e176]: Romand
          - heading "Juicy Lasting Tint - Bare Grape" [level=3] [ref=e177]
          - generic [ref=e178]: 175.000 ₫
        - article [ref=e179] [cursor=pointer]:
          - generic [ref=e180]:
            - img "Juicy Lasting Tint - Nucadamia" [ref=e181]
            - generic [ref=e182]: BEAUTY PICK
          - generic [ref=e183]: Romand
          - heading "Juicy Lasting Tint - Nucadamia" [level=3] [ref=e184]
          - generic [ref=e185]: 175.000 ₫
        - article [ref=e186] [cursor=pointer]:
          - generic [ref=e187]:
            - img "Juicy Lasting Tint - Jujube" [ref=e188]
            - generic [ref=e189]: BEAUTY PICK
          - generic [ref=e190]: Romand
          - heading "Juicy Lasting Tint - Jujube" [level=3] [ref=e191]
          - generic [ref=e192]: 175.000 ₫
        - article [ref=e193] [cursor=pointer]:
          - generic [ref=e194]:
            - img "Juicy Lasting Tint - Figfig" [ref=e195]
            - generic [ref=e196]: BEAUTY PICK
          - generic [ref=e197]: Romand
          - heading "Juicy Lasting Tint - Figfig" [level=3] [ref=e198]
          - generic [ref=e199]: 175.000 ₫
        - article [ref=e200] [cursor=pointer]:
          - generic [ref=e201]:
            - img "Revive Eye Serum Ginseng + Retinal" [ref=e202]
            - generic [ref=e203]: BEAUTY PICK
          - generic [ref=e204]: Beauty of Joseon
          - heading "Revive Eye Serum Ginseng + Retinal" [level=3] [ref=e205]
          - generic [ref=e206]: 330.000 ₫
        - article [ref=e207] [cursor=pointer]:
          - generic [ref=e208]:
            - img "Ginseng Essence Water" [ref=e209]
            - generic [ref=e210]: BEAUTY PICK
          - generic [ref=e211]: Beauty of Joseon
          - heading "Ginseng Essence Water" [level=3] [ref=e212]
          - generic [ref=e213]: 320.000 ₫
        - article [ref=e214] [cursor=pointer]:
          - generic [ref=e215]:
            - img "Dynasty Cream" [ref=e216]
            - generic [ref=e217]: BEAUTY PICK
          - generic [ref=e218]: Beauty of Joseon
          - heading "Dynasty Cream" [level=3] [ref=e219]
          - generic [ref=e220]: 390.000 ₫
        - article [ref=e221] [cursor=pointer]:
          - generic [ref=e222]:
            - img "Glow Serum Propolis + Niacinamide" [ref=e223]
            - generic [ref=e224]: BEAUTY PICK
          - generic [ref=e225]: Beauty of Joseon
          - heading "Glow Serum Propolis + Niacinamide" [level=3] [ref=e226]
          - generic [ref=e227]: 290.000 ₫
      - button "XEM THÊM" [ref=e228] [cursor=pointer]
  - contentinfo [ref=e229]:
    - generic [ref=e230]: MAKEUPSTORE BEAUTY
    - paragraph [ref=e231]: Beauty for every you.
    - text: © 2026 MakeupStore Beauty. All rights reserved.
  - generic [ref=e232]:
    - generic [ref=e233]:
      - heading "Túi hàng của bạn" [level=3] [ref=e234]
      - button "×" [ref=e235] [cursor=pointer]
    - paragraph [ref=e237]: Túi hàng đang trống.
    - generic [ref=e238]:
      - generic [ref=e239]:
        - generic [ref=e240]: Tạm tính
        - generic [ref=e241]: 0 ₫
      - button "TIẾN HÀNH THANH TOÁN" [ref=e242] [cursor=pointer]
  - button "✦ Beauty AI" [ref=e243] [cursor=pointer]
```

# Test source

```ts
  6   |     waitForProducts
  7   | } = require('./helpers');
  8   | 
  9   | test.describe('STORE UI - Kiểm thử giao diện cửa hàng', () => {
  10  | 
  11  |     test.beforeEach(async ({ page }) => {
  12  |         await openHome(page);
  13  |     });
  14  | 
  15  |     test('TC_UI_01 - Hiển thị trang chủ', async ({ page }) => {
  16  |         await expect(page).toHaveTitle(/.+/);
  17  | 
  18  |         await expect(page.locator('#productGrid')).toBeVisible();
  19  | 
  20  |         await waitForProducts(page);
  21  |     });
  22  | 
  23  |     test('TC_UI_02 - Hiển thị danh sách sản phẩm', async ({ page }) => {
  24  |         await waitForProducts(page);
  25  | 
  26  |         const products = page.locator('#productGrid .product-card');
  27  | 
  28  |         await expect(products.first()).toBeVisible();
  29  | 
  30  |         expect(await products.count()).toBeGreaterThan(0);
  31  |     });
  32  | 
  33  |     test('TC_UI_03 - Mở chi tiết sản phẩm', async ({ page }) => {
  34  |         await waitForProducts(page);
  35  | 
  36  |         await page.locator('#productGrid .product-card').first().click();
  37  | 
  38  |         await expect(page.locator('#productModal')).toHaveClass(/show/);
  39  | 
  40  |         await expect(page.locator('#productDetail')).toBeVisible();
  41  | 
  42  |         await expect(page.locator('#productDetail h2')).toBeVisible();
  43  |     });
  44  | 
  45  |     test('TC_UI_04 - Đóng modal chi tiết sản phẩm bằng nút X', async ({ page }) => {
  46  |         await waitForProducts(page);
  47  | 
  48  |         await page.locator('#productGrid .product-card').first().click();
  49  | 
  50  |         await expect(page.locator('#productModal')).toHaveClass(/show/);
  51  | 
  52  |         await page.locator('#productModal [data-close]').click();
  53  | 
  54  |         await expect(page.locator('#productModal')).not.toHaveClass(/show/);
  55  |     });
  56  | 
  57  |     test('TC_UI_05 - Mở thanh tìm kiếm', async ({ page }) => {
  58  |         await page.locator('#searchToggle').click();
  59  | 
  60  |         await expect(page.locator('#searchBar')).not.toHaveClass(/hidden/);
  61  |     });
  62  | 
  63  |     test('TC_UI_06 - Tìm kiếm sản phẩm', async ({ page }) => {
  64  |         await page.locator('#searchToggle').click();
  65  | 
  66  |         await page.locator('#searchInput').fill('son');
  67  | 
  68  |         await page.locator('#searchGo').click();
  69  | 
  70  |         await page.waitForTimeout(1000);
  71  | 
  72  |         await expect(page.locator('#productGrid')).toBeVisible();
  73  |     });
  74  | 
  75  |     test('TC_UI_07 - Lọc sản phẩm theo danh mục', async ({ page }) => {
  76  |         const categoryFilter = page.locator('#categoryFilter');
  77  | 
  78  |         await expect(categoryFilter).toBeVisible();
  79  | 
  80  |         const options = await categoryFilter.locator('option').count();
  81  | 
  82  |         if (options > 1) {
  83  |             await categoryFilter.selectOption({
  84  |                 index: 1
  85  |             });
  86  | 
  87  |             await page.waitForTimeout(1000);
  88  | 
  89  |             await expect(page.locator('#productGrid')).toBeVisible();
  90  |         }
  91  |     });
  92  | 
  93  |     test('TC_UI_08 - Sắp xếp sản phẩm theo giá', async ({ page }) => {
  94  |         const sortFilter = page.locator('#sortFilter');
  95  | 
  96  |         await expect(sortFilter).toBeVisible();
  97  | 
  98  |         await sortFilter.selectOption('price-asc');
  99  | 
  100 |         await page.waitForTimeout(1000);
  101 | 
  102 |         await expect(page.locator('#productGrid')).toBeVisible();
  103 |     });
  104 | 
  105 |     test('TC_UI_09 - Mở giỏ hàng', async ({ page }) => {
> 106 |         await page.locator('#cartBtn').click();
      |                                        ^ TimeoutError: locator.click: Timeout 10000ms exceeded.
  107 | 
  108 |         await expect(page.locator('#cartDrawer')).toHaveClass(/open/);
  109 |     });
  110 | 
  111 |     test('TC_UI_10 - Mở giao diện đăng nhập', async ({ page }) => {
  112 |         await page.locator('#accountBtn').click();
  113 | 
  114 |         await expect(page.locator('#authModal')).toHaveClass(/show/);
  115 | 
  116 |         await expect(page.locator('#loginInput')).toBeVisible();
  117 | 
  118 |         await expect(page.locator('#loginPassword')).toBeVisible();
  119 |     });
  120 | 
  121 | });
  122 | 
```