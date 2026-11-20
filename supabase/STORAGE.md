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
Chưa có màn hình chọn ảnh và chưa chuyển tài nguyên hiện tại của web lên Storage.

Kiểm tra thủ công khi nối vào giao diện: đăng nhập, chọn ảnh PNG/JPG dưới 5 MB,
xác nhận trả về URL mở được khi chưa đăng nhập; dùng tài khoản khác kiểm tra
không thể xóa hoặc ghi đè ảnh đó. Sau đó xóa ảnh thử bằng tài khoản đã tải lên.

Tham khảo: [Storage access control](https://supabase.com/docs/guides/storage/security/access-control),
[upload JavaScript](https://supabase.com/docs/reference/javascript/storage-from-upload).
