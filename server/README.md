# FutureLearn Express API

Server dùng Express 5 và ES modules, kết nối PostgreSQL qua `pg.Pool` trong `db.mjs`. `app.mjs` tạo ứng dụng qua `createApiApp()` và giữ hàm `createApiServer()` trả về HTTP server để khởi động, kiểm thử và đóng kết nối như trước. `index.mjs` nạp môi trường, gắn database adapter và chạy server.

Nghiệp vụ tư vấn nằm trong [module Consultations](modules/consultations/README.md): routes, controller, service, repository và validator. Module dùng pool được truyền từ `index.mjs`, không tạo kết nối hoặc database riêng. `app.mjs` chỉ gắn router tại `/api/consultations`; Health và Catalog vẫn giữ vị trí hiện tại.

`shared/auth/index.mjs` tạo một bộ middleware `authenticate` và `requirePermission` dùng chung. `index.mjs` khởi tạo bộ này từ cấu hình môi trường một lần; các module chọn middleware cần dùng ngay trong routes. Không truyền một guard riêng qua các file khởi động cho mỗi endpoint.

## Chạy trên máy

Cài dependency bằng `npm install` từ thư mục gốc. Cấu hình `DATABASE_URL` trong `.env.local` trỏ tới PostgreSQL hiện có; với Supabase pooler, dùng kết nối TLS như hướng dẫn trong `supabase/README.md`. Không chạy migration chỉ để khởi động Express.

```sh
npm run server:dev
```

Server mặc định tại `http://127.0.0.1:3001`. Chạy `npm run dev` trong terminal khác để mở frontend; proxy Vite đã chuyển `/api` tới server này. `npm run server` chạy server không có chế độ tự khởi động lại.

## Biến môi trường

| Biến | Mặc định / mục đích |
| --- | --- |
| `DATABASE_URL` | Bắt buộc, kết nối PostgreSQL; chỉ đặt ở server |
| `DATABASE_SSL_CA` | Đường dẫn CA tùy chọn; nếu dùng Supabase pooler mà không đặt, server tải CA qua HTTPS |
| `DATABASE_POOL_MAX` | 10 kết nối, giới hạn trong khoảng 1–30 |
| `API_HOST` | `127.0.0.1`; đặt `0.0.0.0` khi môi trường triển khai yêu cầu |
| `API_PORT` | `3001` |
| `API_CORS_ORIGIN` | Một hoặc nhiều origin frontend, phân cách bằng dấu phẩy; dev mặc định cho localhost/127.0.0.1 cổng 5173, 4173, 4175; production mặc định chỉ cùng origin |
| `API_TRUST_PROXY` | Mặc định không tin proxy; chỉ đặt IP/subnet proxy đã biết, hoặc `loopback` nếu reverse proxy thực sự chạy trên cùng máy |
| `CONSULTATION_MANAGER_IDS` | Tạm không áp dụng cho GET tư vấn; giữ cấu hình để dùng lại khi bật kiểm tra quyền quản lý |
| `VITE_API_BASE_URL` | Biến build của frontend khi API khác origin, ví dụ `https://api.example.com`; không thêm `/api` |

`API_TRUST_PROXY` nhận danh sách địa chỉ/subnet phân cách bằng dấu phẩy theo cấu hình Express. Chỉ tin các proxy thực sự kiểm soát và ghi đè header chuyển tiếp. Giới hạn gửi tư vấn dùng `req.ip`; mặc định bỏ qua `X-Forwarded-For` do client tự gửi.

## Gửi form tư vấn từ client

Mở hai terminal, chạy `npm run server:dev` và `npm run dev`. Mở trang ở địa chỉ Vite in ra (thường `http://localhost:5173`), điền form và gửi. Frontend mặc định POST `/api/consultations` qua proxy Vite tới API cổng 3001, không cần đăng nhập. Không mở trực tiếp file HTML bằng `file://`.

Nếu client gọi API ở origin khác, đặt `VITE_API_BASE_URL` bằng địa chỉ server và `API_CORS_ORIGIN` bằng origin client, ví dụ:

```dotenv
VITE_API_BASE_URL=http://127.0.0.1:3001
API_CORS_ORIGIN=http://localhost:5173,http://127.0.0.1:5173
```

Khởi động lại frontend và backend sau khi sửa môi trường. `VITE_API_BASE_URL` không thêm `/api` và phải được cấu hình lúc build nếu triển khai frontend tĩnh. Khi production khác origin, đặt `NODE_ENV=production` và origin website cụ thể trong `API_CORS_ORIGIN`; địa chỉ API phải truy cập được từ máy người dùng. CORS trả origin phù hợp cho cả preflight OPTIONS, kết quả thành công và lỗi; form chỉ báo thành công khi API trả `ok: true`.

## API

| Method | Đường dẫn | Chức năng |
| --- | --- | --- |
| GET | `/api/health` | Tình trạng server và kết nối database |
| GET | `/api/catalog/summary` | Số lượng nội dung đã xuất bản |
| POST | `/api/consultations` | Kiểm tra và lưu yêu cầu tư vấn |
| GET | `/api/consultations` | 50 yêu cầu mới nhất; tạm cho mọi tài khoản có Bearer access token hợp lệ, không kiểm tra danh sách quản lý |

POST yêu cầu `Content-Type: application/json`, body tối đa 16 KiB, không nhận body nén. Các trường: `full_name`, `phone_number` (10 chữ số), `consultation_class`, `channel` (`ambassador`, `advertising`, `school`, `other`). Response thành công là 201; lỗi kiểm tra dữ liệu là 400, quá dung lượng là 413, sai định dạng là 415, quá tần suất là 429 kèm `Retry-After`. Giới hạn mặc định: 10 lần gửi/IP/15 phút, lưu trong bộ nhớ từng tiến trình và được đặt lại khi khởi động lại server.

Các response lỗi dùng JSON; lỗi database trả thông báo chung. Middleware giữ CORS, `Cache-Control: no-store`, `X-Content-Type-Options: nosniff`, tắt `X-Powered-By` và ETag.

## Kiểm tra và triển khai

```sh
npm run test:server
npm run db:server:check
npm run test:consultations:db
```

Kiểm thử API dùng database adapter giả lập, không ghi database thật. Lệnh `db:server:check` kiểm tra kết nối thật bằng truy vấn chỉ đọc.

`test:consultations:db` gọi POST/GET HTTP API với dữ liệu giả lập qua repository thật trong một transaction, đọc lại bản ghi để đối chiếu, rồi rollback và xác nhận bản ghi thử không còn. Supabase Auth trong script được giả lập bằng tài khoản quản lý thử; không dùng tài khoản thật. Không gửi email hoặc gọi điện.

## Thêm một API trong module hiện có

Ví dụ thêm một thao tác vào Consultations:

1. `modules/consultations/consultations.routes.mjs`: khai báo method/path và middleware. API riêng tư dùng `security.authenticate`, sau đó `security.requirePermission('consultations:read')` nếu dùng cùng quyền đọc.
2. `consultations.controller.mjs`: lấy input đã kiểm tra, gọi service, trả HTTP status và JSON.
3. `consultations.service.mjs`: thêm xử lý nghiệp vụ cần thiết.
4. `consultations.repository.mjs`: thêm truy vấn có tham số nếu thao tác cần database.
5. `consultations.validator.mjs`: bổ sung kiểm tra body/query/params nếu API có đầu vào mới.
6. Thêm kiểm thử tương ứng và cập nhật tài liệu API.

Không phải API nào cũng cần sửa cả năm file: có thể dùng lại service/repository/validator hiện có. Không sửa `server/index.mjs`, `app.mjs` hoặc `modules/consultations/index.mjs` nếu chỉ thêm endpoint dùng các dependency hiện có. Module index chỉ thay khi cần ghép dependency mới. `app.mjs` thay khi gắn module mới hoặc thay cấu hình HTTP chung; `server/index.mjs` thay khi có tài nguyên khởi động mới.

Nếu thao tác cần một quyền hoàn toàn mới, khai báo quy tắc cấp quyền trong `shared/auth/index.mjs`; quyền chưa được khai báo luôn bị từ chối. Danh sách quản lý hiện đọc từ cấu hình server, không lấy vai trò tự khai trong `user_metadata`.

Bản build frontend trong `dist/` không chứa tiến trình API. Khi triển khai, chạy `npm run server` như một dịch vụ riêng và cấu hình reverse proxy cho `/api`, hoặc cấu hình API khác origin bằng các biến ở trên. Server xử lý SIGINT/SIGTERM để đóng HTTP server và pool. Nền tảng chạy API cần cài dependency phát triển vì `db.mjs` hiện dùng `loadEnv` từ Vite; nếu bỏ dependency phát triển, cần tách phần nạp môi trường trước.
