# Cơ sở dữ liệu FutureLearn

Bucket ảnh công khai `futurelearn`, policy và hàm upload dùng chung được mô tả tại
[Lưu ảnh website](STORAGE.md). Migration mới cấu hình giới hạn ảnh và quyền theo tài khoản.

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

Chưa thay các thao tác localStorage ở frontend, chưa triển khai endpoint chấm điểm/cộng thưởng/tư vấn. Bucket Storage `futurelearn` có policy ảnh theo tài khoản và hàm upload dùng chung; xem [STORAGE.md](STORAGE.md). Phiên bản hoạt động đã có kết quả phải được giữ lại, phiên bản nội dung mới tạo hàng `activities` mới. Không lưu đáp án chấm điểm riêng tư trong `activities.settings` vì nội dung xuất bản có thể đọc từ client.

## Seed nội dung cũ

Migration `20261120160000_legacy_content_seed.sql` lấy nội dung từ các tệp `src/dashboard/data/`: Toán, tiếng Anh, từ vựng Động vật/Trái cây/Màu sắc, tiêu đề và hướng dẫn sáu nhiệm vụ Sao Thủy, định nghĩa huy hiệu. Migration cũng bổ sung `vocabulary_items.example_sentence` để giữ câu ví dụ hiện có.

| Bảng | Số bản ghi seed | Được xuất bản ban đầu |
| --- | ---: | ---: |
| `subjects` | 2 | 2 |
| `units` | 8 | 5 |
| `lessons` | 6 | 5 |
| `activities` | 16 | 16 |
| `vocabulary_items` | 30 | 30 |
| `badge_definitions` | 12 | 12 |

Ba chặng So sánh các số, Phép trừ và Các hình khối được lưu dưới dạng nháp, cùng bài giới thiệu Hình học, vì hiện chưa có luồng bài tập riêng hoàn chỉnh. Không dùng trạng thái demo `completed/current/locked` làm dữ liệu hoàn thành thực tế. Những huy hiệu có ngưỡng vượt số nội dung hiện tại vẫn giữ điều kiện gốc, không tự trao cho tài khoản nào.

Slug kế thừa ID cũ: môn `math`/`english`, chặng Toán `numbers`/`compare`/`addition`/`subtraction`/`shapes`, chủ đề tiếng Anh `animals`/`fruit`/`colors`, hoạt động tiếng Anh `learn`/`practice`/`quiz`, nhiệm vụ Toán `mission-1` đến `mission-6`. Một từ như `orange` thuộc hai chủ đề có ID database khác nhau; không dùng riêng slug từ làm định danh toàn cục.

Mọi INSERT dùng `ON CONFLICT ... DO NOTHING`: chạy lại không tạo trùng và giữ nội dung đã sửa trên database. Bản seed không chứa tên học viên demo, số sao, kết quả, tiến độ, huy hiệu đã nhận, thông tin tư vấn hoặc mục tiêu cá nhân. Runner kiểm tra số bản ghi của các bảng cá nhân trước/sau seed. Không tạo sẵn người học cho tài khoản đang có.

Đường dẫn hình ảnh được lưu theo thư mục gốc ứng dụng (`dashboard/...`); các tệp tiếp tục được host cùng website, chưa chuyển sang Storage. Logic sinh câu hỏi Toán và chấm bài vẫn nằm trong mã nguồn. `activities.settings` chỉ chứa định danh cũ, route, hướng dẫn và số câu; không nhập đáp án vào bảng nội dung công khai.

```powershell
npm run db:seed:check
npm run db:preview
npm run db:migrate
npm run db:verify
```

`db:seed:check` so sánh snapshot SQL với nguồn TypeScript và kiểm tra các tệp ảnh tham chiếu tồn tại. Có thể chạy `node scripts/generate-content-seed.mjs` để tạo snapshot lần đầu; script từ chối ghi đè migration đã có nếu nội dung nguồn thay đổi. Muốn cập nhật catalog sau này phải tạo migration mới.

Kiểm tra database còn xác minh đủ từ/câu ví dụ, sáu nhiệm vụ, quyền đọc nội dung công khai và thử chạy lại toàn bộ 74 INSERT trong savepoint: không tăng số bản ghi hoặc ghi đè nội dung sửa thử. Toàn bộ dữ liệu thử được rollback.

Dashboard lấy nội dung, hồ sơ và dữ liệu học từ Supabase qua `src/dashboard/lib/remote.ts`. Không dùng fixture/localStorage làm nguồn dự phòng khi mất kết nối. Các tệp nội dung cũ chỉ còn phục vụ snapshot seed, kiểm thử và logic sinh câu hỏi Toán.

## Tích hợp dashboard

Migration `20261120180000_learning_api.sql` bổ sung các RPC được xác thực:

- `ensure_default_learner`: tạo hồ sơ người học đầu tiên khi tài khoản chưa có liên kết; khóa theo tài khoản để tránh tạo trùng khi mở nhiều tab.
- `save_vocabulary_learning`: lưu từ đã học và vị trí tiếp tục, cộng 20 sao một lần khi hoàn thành toàn bộ từ trong bài.
- `submit_vocabulary_attempt`: nhận lựa chọn đầu tiên cho từng từ, kiểm tra đầy đủ câu trả lời và tính điểm trên database; `request_id` bảo đảm gửi lại không tạo trùng lượt.
- `save_mission_progress`: lưu tiến độ sáu nhiệm vụ Sao Thủy theo trình tự, không làm giảm tiến độ đã có từ tab/thiết bị khác. Đây là tiến độ học do client báo, không phải điểm kiểm tra đã xác minh.
- `submit_addition_attempt`: tính kết quả thử thách phép cộng từ cấu hình hoạt động trên database.
- `claim_learning_badge`: kiểm tra điều kiện trên database trước khi nhận huy hiệu. Thành tích yêu cầu bài tập đã chấm không lấy từ trạng thái hoàn thành client tự khai báo.

Các RPC dùng `SECURITY DEFINER` với `search_path` rỗng, kiểm tra quyền theo membership, nội dung xuất bản và đầu vào. Client không còn INSERT/UPDATE trực tiếp `activity_progress`/`vocabulary_progress`; quyền đọc RLS giữ nguyên. Điểm, sao và huy hiệu vẫn chỉ được ghi từ máy chủ.

Lớp tải chung chặn render trang học cho tới khi tải xong dữ liệu, chuyển khách về hộp thoại đăng nhập, hiển thị lỗi có nút thử lại và không nhập tiến độ demo vào tài khoản mới. Thông báo lưu lỗi có nút thử lưu lại; rời trang khi còn dữ liệu chưa lưu sẽ được trình duyệt cảnh báo. Hồ sơ người học được chọn lưu trong `sessionStorage` theo ID tài khoản, chỉ là tùy chọn giao diện; dữ liệu học vẫn được lấy và phân quyền qua Supabase. Thu gọn sidebar tiếp tục là tùy chọn cục bộ.

Trang chủ, Toán, tiếng Anh, từ vựng, huy hiệu và báo cáo phụ huynh dùng cùng dữ liệu người học. Lịch sử, sao, chuỗi ngày học và báo cáo tính từ các bản ghi thật theo múi giờ của người học; khi chưa học, số liệu bắt đầu từ 0. Mục tiêu mặc định là gợi ý giao diện khi chưa có thiết lập cá nhân, không tạo kết quả giả. Nội dung giới thiệu marketing và các minh họa bố cục vẫn nằm cùng website; form tư vấn chưa có endpoint tiếp nhận.

`scripts/check-learning-api.mjs` kiểm tra các RPC bằng fixture rollback trên database. `scripts/check-remote-dashboard.cjs` đọc catalog công khai thật, giả lập Auth và API riêng của người học để kiểm tra chín route, tải lại tiến độ, lỗi mạng/thử lại và chuyển hướng khi chưa đăng nhập; không ghi tài khoản thực. Chạy với `BASE_URL`, `PLAYWRIGHT_MODULE` và trình duyệt Edge hoặc `BROWSER_CHANNEL` tương ứng.

Tài liệu tham chiếu: [kết nối Postgres](https://supabase.com/docs/guides/database/connecting-to-postgres), [RLS](https://supabase.com/docs/guides/database/postgres/row-level-security), [database functions](https://supabase.com/docs/guides/database/functions).
