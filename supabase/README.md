# Cơ sở dữ liệu FutureLearn

Migration khởi tạo gồm **16 bảng ứng dụng**: 14 bảng cốt lõi, yêu cầu tư vấn và mục tiêu học tập. Không tạo `learning_sessions`, không nhập tiến độ minh họa hoặc dữ liệu localStorage. Các bảng thuộc `auth` và `storage` do Supabase quản lý.

## Các bảng

| Nhóm | Bảng | Dữ liệu |
| --- | --- | --- |
| Tài khoản | `profiles` | Hồ sơ của tài khoản Supabase Auth |
| Người học | `learners` | Tên, lớp và múi giờ của người học |
| Phân quyền | `learner_memberships` | Liên kết tài khoản–người học và vai trò |
| Nội dung | `subjects` | Môn học |
| Nội dung | `units` | Chặng hoặc chủ đề trong môn |
| Nội dung | `lessons` | Bài học trong chặng/chủ đề |
| Nội dung | `activities` | Hoạt động học, luyện tập, kiểm tra, nhiệm vụ; có phiên bản |
| Nội dung | `vocabulary_items` | Từ vựng, nghĩa, đường dẫn hình ảnh và âm thanh |
| Học tập | `activity_progress` | Trạng thái và vị trí tiếp tục học |
| Học tập | `exercise_attempts` | Kết quả từng lần làm bài, gắn phiên bản hoạt động |
| Học tập | `vocabulary_progress` | Mỗi từ đã học có một bản ghi cho từng người học |
| Thành tích | `reward_events` | Sổ cộng/trừ sao, chống cộng lặp bằng `source_key` |
| Thành tích | `badge_definitions` | Định nghĩa và điều kiện huy hiệu |
| Thành tích | `learner_badges` | Huy hiệu đạt được và thời điểm nhận |
| Tư vấn | `consultation_requests` | Thông tin và trạng thái yêu cầu tư vấn |
| Mục tiêu | `learning_goals` | Mục tiêu ngày/tuần; không lưu số hoàn thành trùng lặp |

Tiến độ bài/chủ đề, tổng sao, độ chính xác và biểu đồ được tổng hợp từ dữ liệu gốc. Chưa có bảng chi tiết từng câu trả lời, lớp học, thanh toán hoặc phiên đo thời lượng học.

## Phân quyền

- Tất cả 16 bảng bật RLS và khai báo quyền truy cập tường minh.
- `profiles`: người dùng đọc/sửa hồ sơ của mình; không có trường tự cấp quyền quản trị.
- `owner`: đọc dữ liệu, ghi tiến độ, sửa hồ sơ người học và mục tiêu.
- `learner`: đọc dữ liệu và ghi tiến độ học.
- `guardian`: đọc báo cáo, sửa hồ sơ người học và mục tiêu; không ghi tiến độ thay người học.
- Quan hệ thành viên và vai trò chỉ được cấp qua mã máy chủ đáng tin cậy. Trình duyệt không được tự thêm thành viên hoặc nâng quyền.
- Khách và tài khoản đăng nhập chỉ đọc nội dung đã xuất bản, bao gồm điều kiện các cấp cha đã xuất bản.
- Kết quả chấm điểm, sao và huy hiệu: trình duyệt chỉ đọc theo quyền thành viên. Máy chủ xác minh bài nộp và điều kiện trước khi ghi bằng `service_role`.
- Yêu cầu tư vấn chỉ nhận qua endpoint máy chủ có kiểm tra dữ liệu và giới hạn tần suất; chưa mở quyền INSERT trực tiếp cho khách. Người dùng đăng nhập chỉ xem yêu cầu gắn với tài khoản mình.
- Các helper kiểm tra quyền nằm trong schema `private`, dùng `SECURITY DEFINER` với `search_path` rỗng. Không đưa schema này vào danh sách exposed schemas của Data API.

`activity_progress` và `vocabulary_progress` là tiến độ do người học khai báo, không được dùng làm bằng chứng chấm điểm hoặc cộng thưởng trực tiếp từ trình duyệt.

## Khởi tạo hồ sơ và người học

Trigger `futurelearn_auth_user_created` tự tạo `profiles` khi đăng ký tài khoản mới. Migration cũng bổ sung hồ sơ cho tài khoản đang có, không thay đổi mật khẩu hay thông tin trong `auth.users`.

Tạo người học bằng RPC `create_learner` khi người dùng đã đăng nhập:

```ts
const { data: learnerId, error } = await supabase.rpc('create_learner', {
  display_name: 'Tên người học',
  grade: 3,
  timezone: 'Asia/Bangkok',
});
```

RPC tạo người học và liên kết `owner` trong cùng giao dịch. Không tự tạo người học bằng tên hoặc tiến độ demo. Khi triển khai giao diện, lưu lựa chọn người học hiện tại và truy vấn dữ liệu theo `learner_id`.

Xóa người học sẽ xóa dữ liệu học của hồ sơ đó qua khóa ngoại. Xóa tài khoản Auth sẽ xóa profile và liên kết thành viên, nhưng giữ người học có thể còn được tài khoản khác quản lý; `created_by` trở thành NULL. Việc chuyển quyền chủ hồ sơ hoặc xử lý hồ sơ không còn thành viên phải được thực hiện ở luồng quản trị máy chủ.

## Chạy qua session pooler

Thư viện `pg` là dev dependency, chỉ dùng trong script Node, không được import vào ứng dụng trình duyệt.

`.env.local` cần có `DATABASE_URL` trỏ tới session pooler của cùng dự án với `VITE_SUPABASE_URL`, cổng **5432**. Tệp này đã được Git bỏ qua. Không dùng tiền tố `VITE_` cho thông tin database hoặc service key.

```powershell
npm run db:check
npm run db:preview
npm run db:migrate
npm run db:verify
```

- `check`: xác minh kết nối, liệt kê bảng, đếm tài khoản; không sửa dữ liệu.
- `preview`: chạy migration và kiểm tra phân quyền trong giao dịch rồi rollback toàn bộ.
- `migrate`: áp dụng migration chưa chạy, kiểm tra trong cùng giao dịch rồi mới commit. Lỗi bất kỳ sẽ rollback.
- `verify`: kiểm tra schema và phân quyền đã triển khai; rollback toàn bộ fixture thử nghiệm.

Script tải CA qua HTTPS từ kho chứng chỉ Supabase, xác minh CA và hostname pooler, không tắt kiểm tra TLS. Có thể đặt `DATABASE_SSL_CA` trong `.env.local` trỏ tới tệp CA tải từ Database Settings để dùng chứng chỉ cục bộ.

Runner ghi phiên bản và SHA-256 vào `private.schema_migrations` (bảng kỹ thuật, không tính vào 16 bảng ứng dụng). Checksum chuẩn hóa CRLF về LF để nhất quán giữa Windows và Linux. Chạy lại migration đã áp dụng sẽ bỏ qua; chỉnh sửa nội dung file đã áp dụng sẽ bị từ chối. Thay đổi tiếp theo phải tạo migration mới. Không trộn runner này với lịch sử Supabase CLI nếu chưa thực hiện baseline/reconcile.

File SQL có `BEGIN`/`COMMIT` nên cũng có thể chạy nguyên file trong SQL Editor. Khi dùng runner sau đó, cần reconcile lịch sử thay vì áp dụng chồng lên schema đã tạo. Script không xóa bảng đang có để ép khớp cấu trúc.

## Kiểm tra và giới hạn hiện tại

`scripts/check-database.mjs` kiểm tra RLS, phân biệt quyền owner/guardian/tài khoản khác/khách, khởi tạo profile, tạo người học nguyên tử, nội dung chưa xuất bản, khóa ngoại phiên bản hoạt động, điểm không hợp lệ, trùng từ, trùng lượt nộp bài và trùng thưởng. Fixture sử dụng tài khoản tạm và luôn rollback, không gửi email.

Đây là schema nền tảng. Chưa chuyển nội dung TypeScript vào database, chưa thay các thao tác localStorage ở frontend, chưa triển khai endpoint chấm điểm/cộng thưởng/tư vấn hay bucket Storage. Nội dung phải được seed với ID/slug ổn định; phiên bản hoạt động đã có kết quả phải được giữ lại, phiên bản nội dung mới tạo hàng `activities` mới. Không lưu đáp án chấm điểm riêng tư trong `activities.settings` vì nội dung xuất bản có thể đọc từ client.

Tài liệu tham chiếu: [kết nối Postgres](https://supabase.com/docs/guides/database/connecting-to-postgres), [RLS](https://supabase.com/docs/guides/database/postgres/row-level-security), [database functions](https://supabase.com/docs/guides/database/functions).
