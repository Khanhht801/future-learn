# Lưu ảnh website

Bucket `futurelearn` là bucket công khai dành cho ảnh được phép xuất hiện trên web.
Không lưu tài liệu riêng tư hoặc ảnh cần giới hạn người xem tại đây.

## Policy và giới hạn

Migration `20261120170000_image_storage.sql` dùng bucket có sẵn, giữ chế độ public
và đặt giới hạn 5 MB mỗi tệp, MIME JPEG/PNG/WebP/GIF. Storage API kiểm tra giới hạn
này; kiểm tra ở trình duyệt giúp báo lỗi sớm. MIME và phần mở rộng không thay thế
việc quét hoặc kiểm tra nội dung tệp ở máy chủ.

- Người dùng Supabase Auth đã đăng nhập được tải lên đường dẫn `<user-id>/<tên-ảnh>`.
- `owner_id` phải trùng tài khoản đang đăng nhập, phần mở rộng là jpg/jpeg/png/webp/gif.
- Mỗi tài khoản chỉ liệt kê và xóa ảnh của chính mình trong thư mục riêng.
- Không cấp UPDATE/upsert: muốn thay ảnh, tải tệp mới để có URL mới.
- Người chưa đăng nhập không được tải lên hoặc xóa tệp.
- Bất kỳ ai có public URL đều xem được ảnh; SELECT policy chỉ giới hạn thao tác liệt kê.
- Các policy chỉ áp dụng cho `futurelearn`. Ảnh quản trị viên tải từ Dashboard
  ngoài thư mục cá nhân vẫn có public URL nhưng không được người dùng tự quản lý.

Policy cho phép mọi tài khoản Auth tải ảnh công khai vào thư mục riêng, không cấp
quyền sửa nội dung bài học hoặc đổi đường dẫn ảnh trong catalog. Chưa có hạn mức
tổng dung lượng theo tài khoản hoặc giới hạn tần suất tải lên.

## Áp dụng và kiểm tra

```powershell
npm run db:preview
npm run db:migrate
npm run db:verify
```

Runner dùng DATABASE_URL trong môi trường riêng, kiểm tra TLS và lịch sử migration.
Preview/verify thử quyền INSERT/SELECT/DELETE/UPDATE với vai trò authenticated,
tài khoản khác và anon trong giao dịch rồi rollback toàn bộ metadata giả lập.
Các kiểm tra này xác minh RLS và cấu hình bucket; không tải binary qua Storage API.
Kiểm tra chỉ bật `storage.allow_delete_query` cục bộ trong savepoint để xóa
metadata giả lập rồi rollback; thao tác xóa thật phải dùng Storage API.

## Sử dụng trong giao diện

`src/image-storage.ts` dùng Supabase client hiện có, chỉ cần publishable key và
phiên đăng nhập người dùng; không đưa database password/service-role key vào trình duyệt.

```tsx
import { uploadImage, deleteImage } from './image-storage';

// Gọi từ onChange của input type="file" sau khi người dùng đăng nhập.
async function handleImage(file: File) {
  try {
    const image = await uploadImage(file);
    // Dùng image.publicUrl cho src ảnh; lưu image.bucket và image.path vào bản ghi
    // có quyền ghi phù hợp nếu cần liên kết ảnh với hồ sơ hoặc nội dung bài học.
    return image;
  } catch (error) {
    // Hiển thị lỗi trong giao diện; không thông báo lưu thành công khi upload lỗi.
    throw error;
  }
}

// Khi người dùng chủ động xóa ảnh đã tải:
// await deleteImage(image.path);
```

Hàm tự xác thực tài khoản, kiểm tra loại/dung lượng, tạo tên UUID trong thư mục
tài khoản, upload không ghi đè và trả `{ bucket, path, publicUrl }`. Không lưu URL
hoặc sửa dữ liệu bài học tự động vì mỗi loại nội dung cần quyền ghi riêng.
Chưa có màn hình chọn ảnh. Các ảnh hiện tại của web được hiển thị từ URL Storage
thông qua bộ chuyển đường dẫn `src/website-images.ts` và các component
`WebsiteImage`/`WebsiteSvgImage`. Bộ chuyển dùng manifest đã xác minh, hỗ trợ
đường dẫn tương đối, đường dẫn ảnh từ catalog và triển khai trong thư mục con.
Ảnh SVG dùng bản PNG đã tải lên. Ảnh nền CSS và favicon dùng URL công khai trực tiếp.
Các chuỗi đường dẫn cũ trong dữ liệu vẫn dùng để tra manifest; trình duyệt nhận URL
Storage khi hiển thị ảnh. Không cần sửa migration seed hoặc dữ liệu catalog.

Kiểm tra thủ công khi nối vào giao diện: đăng nhập, chọn ảnh PNG/JPG dưới 5 MB,
xác nhận trả về URL mở được khi chưa đăng nhập; dùng tài khoản khác kiểm tra
không thể xóa hoặc ghi đè ảnh đó. Sau đó xóa ảnh thử bằng tài khoản đã tải lên.

## Tải hàng loạt ảnh sẵn có qua Storage API

Script `scripts/upload-website-images.mjs` lấy các ảnh đã được Git quản lý trong
`public-home/images`, thư mục assets của dashboard, `logo.png` và `favicon.png`.
Không lấy ảnh chụp kiểm tra trong `test-results` hoặc ảnh chụp giao diện ở thư mục gốc.

Trong `.env.local` (đã được Git bỏ qua), đặt `SUPABASE_SECRET_KEY` hoặc
`SUPABASE_SERVICE_ROLE_KEY` của cùng dự án với `VITE_SUPABASE_URL`. Đây là khóa
máy chủ, chỉ được script Node sử dụng; không dùng tiền tố `VITE_` cho khóa này.

```powershell
npm run storage:preview
npm run storage:upload
npm run storage:verify
```

`preview` kiểm tra ảnh và dung lượng cục bộ, không tải lên. `upload` dùng Storage
API với `upsert: false`, giữ cấu trúc thư mục dưới `website-assets-20261120`.
Ảnh JPG/PNG/WebP/GIF giữ nguyên byte. SVG có bản PNG ở mật độ 144 dpi với hậu tố
`.svg.png` để phù hợp giới hạn MIME hiện tại của bucket. Tệp đã tồn tại chỉ được
chấp nhận khi nội dung công khai khớp SHA-256; nội dung khác bị báo lỗi, không ghi đè.

Sau khi upload, script tải lại từng URL công khai không kèm thông tin xác thực,
kiểm tra dung lượng và SHA-256. `verify` chỉ cần URL dự án, đọc lại danh sách đã
ghi và kiểm tra các ảnh từ Storage. Không dùng khóa máy chủ cho thao tác kiểm tra này.

Đường dẫn và trạng thái từng ảnh nằm trong [website-images.json](website-images.json);
danh sách liên kết dễ xem nằm trong [WEBSITE-IMAGES.md](WEBSITE-IMAGES.md).
Chỉ ảnh có trạng thái `verified` đã được xác minh thành công; nếu có ảnh lỗi,
script trả exit code khác 0 và có thể chạy lại sau khi xử lý nguyên nhân.

Tham khảo: [Storage access control](https://supabase.com/docs/guides/storage/security/access-control),
[upload JavaScript](https://supabase.com/docs/reference/javascript/storage-from-upload).
