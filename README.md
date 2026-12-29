# UniSpace — Personal Work & Life Hub

UniSpace là ứng dụng web quản lý công việc và cuộc sống cá nhân, viết bằng **HTML, CSS và JavaScript thuần** (không framework, không build step). Dữ liệu được lưu bằng `localStorage` trên chính thiết bị của người dùng.

Dự án gồm 4 trang: Dashboard, Smart Expense, Smart Schedule và Liên hệ — hỗ trợ desktop/mobile, 4 theme màu, cỡ chữ linh hoạt, chế độ tương phản cao và song ngữ Việt/Anh.

---

## 1. Cách chạy

### Chạy cục bộ (khuyến nghị)

```bash
# Cách 1: Python
python3 -m http.server 8000
# rồi mở http://localhost:8000/index.html

# Cách 2: VS Code → chuột phải index.html → "Open with Live Server"
```

Mở trực tiếp `index.html` bằng trình duyệt cũng chạy được, nhưng nên dùng một web server tĩnh để mọi tài nguyên và tính năng tải ổn định.

### Yêu cầu

- Trình duyệt hiện đại (Chrome, Edge, Firefox, Safari).
- Không cần Node.js, không cần backend.
- Chart.js, SheetJS (Excel), EmailJS SDK và font Be Vietnam Pro đã được lưu trong `vendor/`, không cần tải từ CDN. Cần Internet để gửi form liên hệ qua dịch vụ EmailJS; các tính năng còn lại vẫn dùng được offline sau khi Service Worker đã lưu ứng dụng vào bộ nhớ đệm.

### Triển khai lên GitHub Pages

1. Đưa toàn bộ nội dung thư mục này lên nhánh mà GitHub Pages đang dùng (`main` / `gh-pages`), giữ nguyên cấu trúc thư mục.
2. Vào **Settings → Pages**, chọn nhánh và thư mục gốc (`/root`).
3. Không cần file cấu hình build. Đường dẫn tài nguyên đều là đường dẫn tương đối nên chạy được cả ở thư mục con (`/Unispace.github.io/`).

---

## 2. Cấu trúc dự án

```
Unispace/
├── index.html          # Dashboard: tài chính, lịch trình, công việc, ghi chú, năng suất
├── expense.html        # Smart Expense: giao dịch, ngân sách, danh mục, chia tiền nhóm, báo cáo, ví
├── schedule.html       # Smart Schedule: lịch tháng/tuần/ngày, agenda, công việc
├── lien_he.html         # Hồ sơ cá nhân, liên hệ, kỹ năng, form góp ý
│
├── css/
│   ├── themes.css      # Token thiết kế + 4 theme + biến màu biểu đồ + component dùng chung
│   ├── index.css       # Giao diện Dashboard
│   ├── expense.css     # Giao diện Smart Expense (gồm biểu đồ & bảng xếp hạng danh mục)
│   ├── schedule.css    # Giao diện Smart Schedule
│   ├── lien_he.css     # Giao diện trang Liên hệ
│   ├── responsive.css  # Điều chỉnh theo breakpoint (dùng chung)
│   ├── mono.css        # Tiện ích in A4 + chọn vai trò (dùng chung)
│   ├── backup.css      # Giao diện Sao lưu & Khôi phục (dùng chung)
│   ├── transition.css  # Hiệu ứng chuyển trang & chuyển danh mục (dùng chung)
│   └── offline.css     # Giao diện trang ngoại tuyến
│
├── js/
│   ├── storage.js      # UniDB: lớp truy cập localStorage, dữ liệu demo, giao dịch định kỳ, nhắc lịch
│   ├── role.js         # Vai trò người dùng (đi làm / sinh viên) + dữ liệu demo tương ứng
│   ├── theme.js        # Theme, cỡ chữ, tương phản, gallery, thanh điều hướng
│   ├── i18n.js         # Chuyển đổi Việt/Anh
│   ├── main.js         # Dashboard
│   ├── expense.js      # Smart Expense (giao dịch, ngân sách, danh mục, nhóm, báo cáo & biểu đồ)
│   ├── schedule.js     # Smart Schedule
│   ├── contact.js      # Trang liên hệ
│   ├── chatbot.js      # UniBot (trợ lý thao tác nhanh)
│   ├── excel.js        # Nhập/xuất Excel, CSV, ICS
│   ├── email-config.js # Cấu hình EmailJS cho form góp ý
│   ├── backup.js       # Sao lưu & Khôi phục (tạo file JSON, xác thực, xem trước, 3 chế độ khôi phục)
│   └── transition.js   # Điều hướng có hiệu ứng, chặn tải lại trang khi bấm lại danh mục đang mở
│
├── assets/
│   ├── avatar.webp
│   ├── ref-google-calendar.png
│   └── ref-money-plus.png
│
├── vendor/
│   ├── chart.umd.min.js
│   ├── email.min.js
│   ├── xlsx.full.min.js
│   └── fonts/          # Be Vietnam Pro: 4 độ đậm × 2 bộ ký tự
│
├── offline.html        # Trang dự phòng khi ngoại tuyến
└── README.md
```

---

## 3. Tính năng chính

### Dashboard (`index.html`)
Tổng số dư, thu/chi tháng, tiến độ ngân sách, biểu đồ thu–chi 7 ngày, giao dịch gần đây, lịch hôm nay & sắp tới, danh sách việc cần làm, ghi chú nhanh và vòng tròn năng suất.

### Smart Expense (`expense.html`)
Giao dịch (thêm/sửa/xóa/sao chép/tìm kiếm/lọc), ngân sách theo tháng & danh mục, danh mục thu/chi, chia tiền nhóm, ví và số dư, báo cáo trực quan.

**Báo cáo & biểu đồ:** biểu đồ tròn (doughnut) chi tiêu theo danh mục kèm bảng xếp hạng — tổng & phần trăm, biểu đồ cột thu/chi 6 tháng, biểu đồ đường dòng tiền 7/30/90 ngày. Mỗi danh mục có một màu cố định (không đổi khi dữ liệu thay đổi), có tooltip số tiền và phần trăm, và trạng thái rỗng riêng khi chưa có dữ liệu.

### Smart Schedule (`schedule.html`)
Lịch tháng/tuần/ngày, agenda, sự kiện lặp theo chuỗi, công việc có deadline, nhập/xuất Excel – CSV – ICS.

### Liên hệ (`lien_he.html`)
Hồ sơ, kênh liên hệ, kỹ năng, học vấn và form góp ý (EmailJS).

### Sao lưu & Khôi phục (mọi trang)
Mở bằng nút hình ổ đĩa trên thanh điều hướng (hoặc menu tài khoản ở Dashboard).

- **Sao lưu:** tạo file `unispace-backup-*.json` chứa toàn bộ giao dịch, giao dịch định kỳ, danh mục, ngân sách, lịch trình, công việc, ghi chú, nhóm chia tiền, ví, hồ sơ người dùng và cài đặt (theme, ngôn ngữ, cỡ chữ, tương phản, tên hiển thị, ảnh đại diện). File có `appId`, `backupVersion`, `schemaVersion`, `createdAt`, `counts`, `integrity.checksum`.
- **Khôi phục:** chọn/kéo thả file → hệ thống **xác thực & xem trước** (số bản ghi trong file, hiện có, mới, trùng, ghi đè, bỏ qua) → chọn chế độ:
  - **Gộp dữ liệu** — giữ dữ liệu hiện tại, thêm bản ghi mới; bản ghi trùng do người dùng quyết định (bỏ qua / giữ bản hiện tại / dùng bản trong file / nhập thành bản riêng).
  - **Khôi phục không gộp** — nhập mọi bản ghi thành bản mới, tự sinh ID mới, giữ `originalId`.
  - **Thay thế dữ liệu** — thay dữ liệu của các mục đã chọn, có cảnh báo và bắt buộc xác nhận.
- **An toàn:** mỗi lần khôi phục đều tự tạo **bản chụp an toàn** trước khi ghi; nếu ghi lỗi, dữ liệu được **rollback** tự động và xác minh lại. Tab “Bản chụp an toàn” cho phép quay lại bất kỳ bản chụp nào.

### Chống trùng lặp khi khôi phục
Ưu tiên so khớp theo `id` ổn định. Khi không có/khác `id`, dùng dấu vân tay theo từng loại dữ liệu (ví dụ giao dịch: ngày + loại + số tiền + tên + danh mục + ví + ghi chú) nên hai giao dịch cùng tên và cùng số tiền nhưng khác ngày **không** bị coi là trùng.

### Hiệu ứng chuyển trang & chuyển danh mục (bản trượt dọc, tối ưu tốc độ)
- **Chuyển giữa các trang**: nội dung **trượt dọc** — đi tiếp theo thứ tự menu thì trang mới trượt lên từ dưới, đi ngược lại thì trượt xuống từ trên. Điều hướng bắt đầu **ngay** (chỉ chờ ~2 khung hình ≈ 33 ms), không còn cảm giác "bấm xong phải đợi".
- **Trang mới hiện ra ngay** ở 62% độ đậm rồi rõ dần, không bắt đầu từ 0 — nhờ vậy nội dung có mặt tức thì thay vì một khoảng trống.
- **Chuyển danh mục trong trang** (6 tab Chi tiêu, 4 chế độ xem Lịch trình): panel mới trượt dọc vào theo thứ tự danh mục, 220 ms.
- **Bấm lại đúng danh mục đang mở**: không tải lại trang, chỉ rung nhẹ + cuộn về đầu; bấm lại tab đang mở thì không render lại nên biểu đồ không chớp.
- Hiệu ứng chỉ dùng `translate3d` + `opacity` (chạy trên compositor, không vẽ lại chữ), `will-change` chỉ bật trong lúc chuyển rồi tự gỡ. Tôn trọng `prefers-reduced-motion`.
- Muốn một liên kết bỏ qua hiệu ứng: thêm thuộc tính `data-no-transition` vào thẻ `<a>`.

---

## 4. Ghi chú kỹ thuật

- Không có build step, không dependency npm, không framework. Mọi thứ chạy trực tiếp trên trình duyệt.
- Dữ liệu chỉ nằm trong `localStorage` của trình duyệt hiện tại (không có backend/cloud). Xóa dữ liệu trình duyệt = mất dữ liệu, vì vậy hãy dùng **Sao lưu** định kỳ.
- Đổi theme/ngôn ngữ được lưu lại và áp dụng cho mọi trang.
- Mã nguồn dùng tiếng Việt cho chú thích và nhãn giao diện, có sẵn bản dịch tiếng Anh trong `js/i18n.js`.
- Hiệu ứng chuyển trang nằm trong `js/transition.js` + `css/transition.css`: chỉ dùng `opacity`/`transform` (không đổi layout, không làm biểu đồ đo sai kích thước), chỉ dùng API thuần của trình duyệt (`sessionStorage`, `history.pushState`, CSS animation) và không cần thư viện ngoài. Mọi phần tử `position: fixed` (modal, thanh điều hướng, chat) đều nằm ngoài `<main>` nên việc trượt `<main>` không làm lệch lớp phủ. Sau khi trang tải xong, `transition.js` còn `prefetch` 3 trang còn lại lúc rảnh để lần chuyển sau nhanh hơn.
- **Trợ năng cho hộp thoại:** mọi hộp thoại (18 hộp thoại trên 4 trang) đều có `role="dialog"`, `aria-modal="true"`, `aria-labelledby` trỏ tới tiêu đề thật. Khi mở, tiêu điểm **tự vào hộp thoại**; `Tab`/`Shift+Tab` **quay vòng bên trong**, không nhảy ra trang phía sau; `Escape` đóng và **trả tiêu điểm về đúng nút đã mở**. Toàn bộ nằm trong `showModal()`/`hideModal()` của `js/storage.js` nên hộp thoại mới thêm tự động được hưởng — chỉ cần gọi `showModal('id')` thay vì tự bật/tắt class. Lớp phủ ngoài không bị gắn `role` trùng (tránh hai dialog lồng nhau).
- **Kiểm tra chất lượng:** `.htmlvalidate.json` đặt sẵn cấu hình cho `npx html-validate` (tắt `no-inline-style` vì các `style=` đều là kích thước động do JS tính). Chạy `npx html-validate index.html expense.html schedule.html lien_he.html` → phải **sạch**. Hai dòng `<!-- [html-validate-disable-next tel-non-breaking] -->` trong `index.html`/`lien_he.html` là để né một lỗi của công cụ (nó quét toạ độ SVG trong thẻ `tel:`), có chú thích ngay tại chỗ.
- **Số điện thoại** dùng `&nbsp;` và thêm lớp `.tel-nowrap` (`white-space: nowrap`) để không bao giờ bị ngắt dòng giữa chừng.
- **Bản dịch:** `js/i18n.js` đã gộp 53 khóa trùng lặp (trước đây bản EN bị bản VI ghi đè ở một số khóa). Khi thêm chuỗi mới, nhớ chỉ khai báo một lần cho mỗi khóa.

---

## 5. Bản **UNI_UP** — cải tiến so với `uniANI(2)`

Tên bản: **UNI_UP** (thư mục `UNI_UP/`). Toàn bộ chức năng cũ giữ nguyên; phần dưới là những gì được thêm.

### 5.1 Thư viện tự host, không phụ thuộc CDN

| Trước | Sau |
|---|---|
| Chart.js, SheetJS, EmailJS SDK tải từ CDN | nằm trong `vendor/` |
| Font Be Vietnam Pro tải từ Google Fonts | `vendor/fonts/*.woff2` + `css/fonts.css` (4 độ đậm × 2 bộ ký tự latin/vietnamese) |

Các file trong `vendor/` đều đang được ứng dụng sử dụng nên không thể xóa cả thư mục nếu vẫn muốn giữ biểu đồ, gửi email, nhập/xuất Excel và font hiện tại. Tám file font được chia theo độ đậm và bộ ký tự để trình duyệt chỉ tải phần cần thiết. Tài nguyên ứng dụng không phụ thuộc CDN; riêng thao tác gửi email cần kết nối tới dịch vụ EmailJS.

**SheetJS (≈ 880 KB) nay chỉ tải khi cần** — bấm “Xuất Excel” hoặc “Nhập file” mới nạp (`js/lazy-libs.js` + `UniLibs.ensureXLSX()`). Tải trang ban đầu nhẹ đi ~308 KB (đã nén).

### 5.2 PWA — cài được lên máy, dùng được khi mất mạng

- `sw.js`: Service Worker **network-first**, có mạng thì luôn lấy bản mới nhất, mất mạng thì trả bản trong cache; trang lạ khi offline → `offline.html`. Danh sách tệp nạp sẵn nằm trong mảng `SHELL` ở đầu tệp — thêm hoặc xóa tệp tĩnh thì sửa mảng này và tăng `VERSION` để trình duyệt bỏ cache cũ.
- `icons/`: icon sinh bằng chính glyph của logo (Chromium chụp từ SVG nên sắc nét).
- `js/pwa.js`: đăng ký Service Worker, thêm mục **“Cài đặt ứng dụng”** vào menu tài khoản (hiện khi trình duyệt cho phép cài; trên iPhone/iPad hiện hướng dẫn “Chia sẻ → Thêm vào MH chính”), báo khi mất/có mạng.
- Lần cài đặt đầu **không** tự tải lại trang (chỉ tải lại khi thực sự có bản mới thay bản cũ đang chạy).

### 5.3 Hoàn tác khi xóa

Xóa giao dịch, ngân sách, danh mục, khoản chi nhóm, nhóm, công việc, sự kiện (và cả chuỗi sự kiện), ghi chú → toast hiện **“Hoàn tác”** trong 8 giây. Rê chuột hoặc chuyển tiêu điểm vào toast thì đồng hồ **tạm dừng**, không bị “cướp” mất cơ hội bấm.

Cách làm: chụp dữ liệu trước khi xóa, hoàn tác chỉ cần ghi lại — giao diện tự vẽ lại nhờ sự kiện `unispace:change` có sẵn. Dùng lại được: `UniUndo.offer(câu thông báo, hàm khôi phục)`.

### 5.4 Nhắc sao lưu định kỳ

`js/reminder.js`: nếu đã có ≥ 5 bản ghi và lần sao lưu gần nhất quá 14 ngày (hoặc chưa từng sao lưu), một banner **nằm trong dòng chảy nội dung** (không đè lên nút bấm) hiện ở đầu trang với 2 lựa chọn “Sao lưu ngay” / “Để sau”. Chọn “Để sau” thì im lặng 7 ngày. Banner chèn đồng bộ trước lần vẽ đầu nên **không gây nhảy bố cục (CLS)**.

### 5.5 Thanh điều hướng ghim khi cuộn

Ở giao diện máy tính/bảng, thanh điều hướng trên cùng **luôn nằm trên cùng** khi cuộn trang (nền đục, có `z-index` riêng, không bị nội dung đè). Giao diện điện thoại (≤ 940 px) thì thanh điều hướng cuộn đi như cũ vì đã có thanh điều hướng cố định dưới đáy màn hình.

Điều kiện để `position: sticky` chạy được: `body` phải dùng `overflow-x: clip` (không phải `hidden`) — `hidden` biến `body` thành vùng cuộn và làm mất tác dụng ghim.

### 5.6 Tự kiểm tra sau khi sửa

Mở trang bằng một web server tĩnh bất kỳ (ví dụ `python3 -m http.server 8080`) rồi xem:

- Console không có lỗi, tab Network không có request 404; request tới dịch vụ EmailJS chỉ phát sinh khi gửi form.
- Chuyển ngôn ngữ EN/VI, đổi theme, thêm/xóa thử một giao dịch (có toast “Hoàn tác”).
- Ngắt mạng (DevTools → Network → Offline) rồi tải lại: trang vẫn mở được nhờ `sw.js`.

### 5.7 Lưu ý khi triển khai

- Service Worker chỉ chạy trên **https** hoặc `localhost` (mở bằng `file://` sẽ bỏ qua, phần còn lại vẫn hoạt động).
- Nếu deploy vào thư mục con (ví dụ `user.github.io/unispace/`), giữ nguyên cấu trúc tương đối — `sw.js` dùng đường dẫn tương đối nên không cần sửa.
- Bật nén gzip/brotli trên server (GitHub Pages/Netlify/Vercel mặc định bật) để giảm dung lượng tải các thư viện trong `vendor/`.
