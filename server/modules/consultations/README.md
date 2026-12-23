# Consultations

Nhận yêu cầu tư vấn từ các form hiện có qua `POST /api/consultations`, lưu vào bảng `public.consultation_requests` trong PostgreSQL của Supabase hiện tại. Không thay đổi frontend, cấu trúc bảng hoặc tạo backend mới.

`GET /api/consultations` lấy tối đa 50 yêu cầu mới nhất, sắp xếp theo `created_at DESC, id DESC`. Response gồm `ok`, `data`, `count`; `count` là số dòng trả về, không phải tổng số dòng trong bảng. Chưa hỗ trợ phân trang hoặc lọc.

## Tổ chức và luồng xử lý

| File | Vai trò |
| --- | --- |
| `index.mjs` | Ghép repository, service, controller và routes |
| `consultations.routes.mjs` | POST, giới hạn tần suất, kiểm tra Content-Type, đọc JSON và chạy validator |
| `consultations.validator.mjs` | Kiểm tra, chuẩn hóa và chọn các trường đầu vào |
| `consultations.controller.mjs` | Gọi service, trả JSON và HTTP 201 khi lưu thành công |
| `consultations.service.mjs` | Điều phối yêu cầu tư vấn công khai, chỉ cho phép ghi các trường nghiệp vụ |
| `consultations.repository.mjs` | INSERT có tham số, dùng pool/client được truyền vào |
| `consultations.test.ts` | Kiểm tra giới hạn dữ liệu và truy vấn có tham số |

Routes dùng middleware chung `security.authenticate` và `security.requirePermission('consultations:read')` cho GET. Module index nhận bộ `security` dùng chung và ghép các thành phần nội bộ; không có guard riêng phải truyền qua nhiều file cho từng API.

1. Người dùng bấm gửi; frontend kiểm tra các trường và gọi `fetch()` với POST, JSON body.
2. Express áp dụng header/CORS, router giới hạn 10 lần gửi/IP/15 phút, yêu cầu JSON không nén tối đa 16 KiB.
3. Validator trim tên/lớp/kênh, bỏ ký tự không phải số trong số điện thoại và kiểm tra dữ liệu. Sai dữ liệu trả 400 kèm `errors` theo tên trường, không gọi database.
4. Controller chuyển dữ liệu hợp lệ sang service. Service chỉ cho phép các trường của biểu mẫu; client không được quyết định `id`, `status`, thời gian hoặc chủ tài khoản.
5. Repository thực hiện INSERT có tham số qua pool hiện có. PostgreSQL kiểm tra constraint, tạo UUID, thời gian và trạng thái mặc định `new`.
6. Khi INSERT hoàn thành, API trả 201 với `id`, `status`, `created_at`, `message`. Form hiện thông báo thành công và xóa nội dung đã nhập.
7. Nếu database lỗi, middleware cuối `app.mjs` trả JSON lỗi 500 với thông báo chung. Frontend hiện lỗi; không reset form. Chi tiết database không trả về client.

Endpoint công khai không yêu cầu đăng nhập và luôn lưu `profile_id = null`; gửi `profile_id` khác null bị từ chối. Việc gắn tài khoản sau này phải lấy danh tính từ Supabase Auth đã xác minh. Service lọc trường đầu vào, repository cũng cố định `profile_id = null`.

## Hợp đồng API

| Trường | Quy tắc |
| --- | --- |
| `full_name` | Chuỗi, 1–150 ký tự sau trim |
| `phone_number` | Chuỗi, đúng 10 chữ số sau chuẩn hóa; không dùng kiểu số để tránh mất số 0 đầu |
| `consultation_class` | Chuỗi, 1–100 ký tự sau trim |
| `channel` | `ambassador`, `advertising`, `school` hoặc `other` |

Các trường bổ sung như `status`, `id` được bỏ qua. Form mở rộng hiện gộp lớp/chương trình/ghi chú vào `consultation_class`; module giữ hợp đồng đó. Mỗi lần POST hợp lệ tạo một yêu cầu mới; hiện chưa có cơ chế chống trùng khi người dùng tự gửi lại. Rate limiter lưu trong bộ nhớ tiến trình, không phải cơ chế chống trùng dữ liệu.

## Kiến thức cơ bản

| Thuật ngữ | Ý nghĩa trong chức năng này |
| --- | --- |
| POST | Phương thức HTTP gửi yêu cầu tạo đăng ký tư vấn; việc tạo chỉ xảy ra khi server xử lý thành công |
| Request Body | Phần dữ liệu đi kèm request, ở đây là JSON chứa tên, điện thoại, lớp, kênh |
| Validation | Kiểm tra dữ liệu trước khi lưu; frontend giúp nhập thuận tiện, backend kiểm tra lại mọi request |
| INSERT | Lệnh SQL thêm một dòng vào bảng; giá trị được truyền bằng tham số `$1`… thay vì nối vào SQL |
| Response | Dữ liệu server trả lại, gồm HTTP status, header và JSON body |
| Status Code | Mã HTTP cho biết kết quả xử lý; khác với trường `status: "new"` là trạng thái xử lý tư vấn |

| HTTP status | Ý nghĩa |
| --- | --- |
| 201 | Đã tạo yêu cầu tư vấn |
| 200 | Đã lấy danh sách yêu cầu tư vấn |
| 401 | Thiếu, sai hoặc hết hạn access token cho GET |
| 403 | Người dùng đã đăng nhập nhưng không có quyền xem tư vấn |
| 400 | Sai dữ liệu, JSON hỏng hoặc tự chỉ định hồ sơ tài khoản |
| 404 | Không có endpoint tương ứng |
| 413 | Body lớn hơn 16 KiB |
| 415 | Sai Content-Type, charset hoặc body nén không được hỗ trợ |
| 429 | Quá tần suất, xem header `Retry-After` |
| 500 | Lỗi hệ thống/database, chưa xác nhận thành công |
| 503 | Chưa cấu hình hoặc dịch vụ xác thực đang gián đoạn |

## Thử bằng Postman

1. Từ thư mục gốc, chạy `npm run server:dev`; cần `DATABASE_URL` hiện có trong `.env.local`. Có thể gọi `GET http://127.0.0.1:3001/api/health` để kiểm tra kết nối trước.
2. Mở Postman, tạo HTTP request với phương thức **POST**, URL `http://127.0.0.1:3001/api/consultations`.
3. Chọn **Body → raw → JSON**. Kiểm tra header `Content-Type: application/json`. Không cần Authorization cho endpoint công khai này.
4. Gửi dữ liệu hoàn toàn giả sau, không dùng tên hoặc điện thoại cá nhân thật:

```json
{
  "full_name": "TEST - Ho so gia lap",
  "phone_number": "0000000000",
  "consultation_class": "TEST - Lop 3",
  "channel": "other"
}
```

Điện thoại toàn số 0 được dùng để thử đúng quy tắc kỹ thuật 10 chữ số; không phải số liên hệ thực. Nhấn **Send**. Kết quả mong đợi là **201 Created**, `ok: true`, `status: "new"`, một UUID trong `id`, thời gian trong `created_at` và thông báo đã ghi nhận.

Để kiểm tra đã lưu, vào Supabase Table Editor → bảng `consultation_requests`, lọc theo đúng `id` vừa nhận và đối chiếu dữ liệu. POST qua Postman ghi thật vào database đang cấu hình; sau khi kiểm tra có thể xóa riêng bản ghi có ID này. Script rollback bên dưới phù hợp khi muốn thử mà không giữ dữ liệu mẫu.

Thử lỗi: đổi `phone_number` thành `"123"`, giữ các trường khác rồi Send. Mong đợi **400**, `ok: false`, `errors.phone_number` có thông báo; không thêm dòng mới. Có thể thử tên rỗng, lớp quá 100 ký tự, kênh `"unknown"`, JSON sai cú pháp hoặc đổi Content-Type sang `text/plain`. Sau hơn 10 lần gửi/IP/15 phút sẽ nhận 429; các lần gửi sai cũng tính vào giới hạn.

Tham khảo giao diện Body/raw/JSON tại [tài liệu Postman](https://learning.postman.com/docs/use/send-requests/create-requests/parameters/).

### Lấy danh sách bằng Postman

Đặt `CONSULTATION_MANAGER_IDS` trong `.env.local` bằng User UID thật của tài khoản quản lý trong Supabase Authentication, nhiều UID phân cách bằng dấu phẩy, sau đó khởi động lại server. Chỉ cấu hình quyền cho tài khoản bạn muốn cho phép đọc danh sách.

Tạo request GET `http://127.0.0.1:3001/api/consultations`, chọn Authorization → Bearer Token và nhập access token từ phiên đăng nhập Supabase của tài khoản đó. Không cần Body. Không dùng publishable key hoặc secret key thay access token. Thành công trả 200; không token/sai token trả 401; tài khoản ngoài danh sách quản lý trả 403. POST tiếp tục công khai như trước.

Server xác minh token với Supabase Auth trước khi kiểm tra UID theo cấu hình server. Kết nối PostgreSQL trực tiếp không tự mang danh tính người dùng, nên quyền đọc danh sách được kiểm tra tại middleware trước khi chạy SELECT. Không thay chính sách RLS để mở dữ liệu ra công khai.

## Kiểm tra tự động

```sh
npm run test:server
npm run test:consultations:db
```

Lệnh đầu kiểm tra POST và GET, bao gồm xác minh token giả lập, quyền quản lý, lỗi database và bảo vệ dữ liệu khi cấu hình Auth thiếu. Lệnh thứ hai dùng Supabase PostgreSQL thật, Auth giả lập, HTTP server tạm trên cổng ngẫu nhiên, POST dữ liệu giả rồi GET danh sách, sau đó ROLLBACK và kiểm tra dữ liệu thử đã biến mất. Không chạy migration hoặc gửi tin nhắn.
