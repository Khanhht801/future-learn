-- Generated from the existing dashboard content by scripts/generate-content-seed.mjs.

-- Catalog only: no demo users, progress, scores, rewards or badge claims.

-- Existing rows are preserved. Seed identities use unique slugs, not random fixture IDs.

BEGIN;

SET LOCAL lock_timeout = '5s';

SET LOCAL statement_timeout = '60s';

ALTER TABLE public.vocabulary_items ADD COLUMN example_sentence text NOT NULL DEFAULT '' CHECK (char_length(example_sentence) <= 1000);

INSERT INTO public.subjects(slug,title,position,is_published) VALUES ('math','Hành tinh Toán',0,true) ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.subjects(slug,title,position,is_published) VALUES ('english','Đảo tiếng Anh',1,true) ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.units(subject_id,slug,title,description,image_path,position,is_published) VALUES ((SELECT id FROM public.subjects WHERE slug='math'),'numbers','Làm quen với số','Sao Thủy','dashboard/math/assets/planet-mercury.svg',0,true) ON CONFLICT (subject_id,slug) DO NOTHING;

INSERT INTO public.units(subject_id,slug,title,description,image_path,position,is_published) VALUES ((SELECT id FROM public.subjects WHERE slug='math'),'compare','So sánh các số','Sao Kim','dashboard/math/assets/planet-venus.svg',1,false) ON CONFLICT (subject_id,slug) DO NOTHING;

INSERT INTO public.units(subject_id,slug,title,description,image_path,position,is_published) VALUES ((SELECT id FROM public.subjects WHERE slug='math'),'addition','Phép cộng','Trái Đất','dashboard/math/assets/planet-earth.svg',2,true) ON CONFLICT (subject_id,slug) DO NOTHING;

INSERT INTO public.units(subject_id,slug,title,description,image_path,position,is_published) VALUES ((SELECT id FROM public.subjects WHERE slug='math'),'subtraction','Phép trừ','Sao Hỏa','dashboard/math/assets/planet-mars.svg',3,false) ON CONFLICT (subject_id,slug) DO NOTHING;

INSERT INTO public.units(subject_id,slug,title,description,image_path,position,is_published) VALUES ((SELECT id FROM public.subjects WHERE slug='math'),'shapes','Các hình khối','Sao Thổ','dashboard/math/assets/planet-saturn.svg',4,false) ON CONFLICT (subject_id,slug) DO NOTHING;

INSERT INTO public.lessons(unit_id,slug,title,description,is_published) VALUES ((SELECT id FROM public.units WHERE subject_id=(SELECT id FROM public.subjects WHERE slug='math') AND slug='numbers'),'numbers','Làm quen với số','Sáu nhiệm vụ khám phá Sao Thủy.',true) ON CONFLICT (unit_id,slug) DO NOTHING;

INSERT INTO public.lessons(unit_id,slug,title,description,is_published) VALUES ((SELECT id FROM public.units WHERE subject_id=(SELECT id FROM public.subjects WHERE slug='math') AND slug='addition'),'addition','Cộng và trừ','Khám phá phép cộng và phép trừ qua những trò chơi thú vị! Luyện cộng và trừ trong phạm vi 10 bằng hình ảnh trực quan.',true) ON CONFLICT (unit_id,slug) DO NOTHING;

INSERT INTO public.lessons(unit_id,slug,title,description,is_published) VALUES ((SELECT id FROM public.units WHERE subject_id=(SELECT id FROM public.subjects WHERE slug='math') AND slug='shapes'),'geometry','Hình học','Làm quen với các hình dạng xung quanh chúng ta! Nhận biết hình tròn, hình vuông, hình tam giác và các khối cơ bản.',false) ON CONFLICT (unit_id,slug) DO NOTHING;

INSERT INTO public.activities(lesson_id,slug,title,kind,settings,position,is_published) VALUES ((SELECT id FROM public.lessons WHERE unit_id=(SELECT id FROM public.units WHERE subject_id=(SELECT id FROM public.subjects WHERE slug='math') AND slug='numbers') AND slug='numbers'),'mission-1','Tô hình theo số','mission','{"legacy_mission_index":0,"hint":"Bấm vào ngôi sao để tô màu. Bấm lại để bỏ màu. Đếm đủ số sao bằng số ở trên nhé!","question_count":10,"route":"dashboard/math/mercury/"}'::jsonb,0,true) ON CONFLICT (lesson_id,slug,content_version) DO NOTHING;

INSERT INTO public.activities(lesson_id,slug,title,kind,settings,position,is_published) VALUES ((SELECT id FROM public.lessons WHERE unit_id=(SELECT id FROM public.units WHERE subject_id=(SELECT id FROM public.subjects WHERE slug='math') AND slug='numbers') AND slug='numbers'),'mission-2','Chọn nhóm có số lượng tương ứng','mission','{"legacy_mission_index":1,"hint":"Đếm từng ngôi sao trong mỗi nhóm, rồi chọn nhóm có số lượng đúng.","question_count":10,"route":"dashboard/math/mercury/"}'::jsonb,1,true) ON CONFLICT (lesson_id,slug,content_version) DO NOTHING;

INSERT INTO public.activities(lesson_id,slug,title,kind,settings,position,is_published) VALUES ((SELECT id FROM public.lessons WHERE unit_id=(SELECT id FROM public.units WHERE subject_id=(SELECT id FROM public.subjects WHERE slug='math') AND slug='numbers') AND slug='numbers'),'mission-3','Hoàn thiện dãy số','mission','{"legacy_mission_index":2,"hint":"Quan sát thứ tự các số. Kéo số thích hợp vào ô trống để hoàn thiện dãy số.","question_count":10,"route":"dashboard/math/mercury/"}'::jsonb,2,true) ON CONFLICT (lesson_id,slug,content_version) DO NOTHING;

INSERT INTO public.activities(lesson_id,slug,title,kind,settings,position,is_published) VALUES ((SELECT id FROM public.lessons WHERE unit_id=(SELECT id FROM public.units WHERE subject_id=(SELECT id FROM public.subjects WHERE slug='math') AND slug='numbers') AND slug='numbers'),'mission-4','So sánh các số','mission','{"legacy_mission_index":3,"hint":"Đếm hoặc đọc hai số. Chọn dấu lớn hơn, bé hơn hoặc bằng nhau.","question_count":10,"route":"dashboard/math/mercury/"}'::jsonb,3,true) ON CONFLICT (lesson_id,slug,content_version) DO NOTHING;

INSERT INTO public.activities(lesson_id,slug,title,kind,settings,position,is_published) VALUES ((SELECT id FROM public.lessons WHERE unit_id=(SELECT id FROM public.units WHERE subject_id=(SELECT id FROM public.subjects WHERE slug='math') AND slug='numbers') AND slug='numbers'),'mission-5','Sắp xếp các số','mission','{"legacy_mission_index":4,"hint":"Bấm lần lượt các số từ bé đến lớn. Bấm số đã chọn để bỏ chọn.","question_count":10,"route":"dashboard/math/mercury/"}'::jsonb,4,true) ON CONFLICT (lesson_id,slug,content_version) DO NOTHING;

INSERT INTO public.activities(lesson_id,slug,title,kind,settings,position,is_published) VALUES ((SELECT id FROM public.lessons WHERE unit_id=(SELECT id FROM public.units WHERE subject_id=(SELECT id FROM public.subjects WHERE slug='math') AND slug='numbers') AND slug='numbers'),'mission-6','Thử thách Sao Thủy','mission','{"legacy_mission_index":5,"hint":"Vận dụng những điều vừa học. Cứ bình tĩnh đếm từng ngôi sao nhé!","question_count":10,"route":"dashboard/math/mercury/"}'::jsonb,5,true) ON CONFLICT (lesson_id,slug,content_version) DO NOTHING;

INSERT INTO public.activities(lesson_id,slug,title,kind,settings,position,is_published) VALUES ((SELECT id FROM public.lessons WHERE unit_id=(SELECT id FROM public.units WHERE subject_id=(SELECT id FROM public.subjects WHERE slug='math') AND slug='addition') AND slug='addition'),'practice','Thử thách phép cộng','practice','{"question_count":1,"route":"dashboard/math/?lesson=addition"}'::jsonb,0,true) ON CONFLICT (lesson_id,slug,content_version) DO NOTHING;

INSERT INTO public.units(subject_id,slug,title,description,image_path,position,is_published) VALUES ((SELECT id FROM public.subjects WHERE slug='english'),'animals','Động vật','Học tên các loài động vật quen thuộc bằng tiếng Anh.','dashboard/english/assets/topic-animals.webp',0,true) ON CONFLICT (subject_id,slug) DO NOTHING;

INSERT INTO public.lessons(unit_id,slug,title,description,is_published) VALUES ((SELECT id FROM public.units WHERE subject_id=(SELECT id FROM public.subjects WHERE slug='english') AND slug='animals'),'animals','Động vật','Học tên các loài động vật quen thuộc bằng tiếng Anh.',true) ON CONFLICT (unit_id,slug) DO NOTHING;

INSERT INTO public.activities(lesson_id,slug,title,kind,settings,position,is_published) VALUES ((SELECT id FROM public.lessons WHERE unit_id=(SELECT id FROM public.units WHERE subject_id=(SELECT id FROM public.subjects WHERE slug='english') AND slug='animals') AND slug='animals'),'learn','Học từ vựng: Động vật','vocabulary','{"legacy_topic_id":"animals","route":"dashboard/english/animals/","question_count":10}'::jsonb,0,true) ON CONFLICT (lesson_id,slug,content_version) DO NOTHING;

INSERT INTO public.activities(lesson_id,slug,title,kind,settings,position,is_published) VALUES ((SELECT id FROM public.lessons WHERE unit_id=(SELECT id FROM public.units WHERE subject_id=(SELECT id FROM public.subjects WHERE slug='english') AND slug='animals') AND slug='animals'),'practice','Luyện tập: Động vật','practice','{"legacy_topic_id":"animals","route":"dashboard/english/animals/","question_count":10}'::jsonb,1,true) ON CONFLICT (lesson_id,slug,content_version) DO NOTHING;

INSERT INTO public.activities(lesson_id,slug,title,kind,settings,position,is_published) VALUES ((SELECT id FROM public.lessons WHERE unit_id=(SELECT id FROM public.units WHERE subject_id=(SELECT id FROM public.subjects WHERE slug='english') AND slug='animals') AND slug='animals'),'quiz','Kiểm tra: Động vật','quiz','{"legacy_topic_id":"animals","route":"dashboard/english/animals/","question_count":10}'::jsonb,2,true) ON CONFLICT (lesson_id,slug,content_version) DO NOTHING;

INSERT INTO public.vocabulary_items(lesson_id,slug,word,meaning,image_path,example_sentence,position,is_published) VALUES ((SELECT id FROM public.lessons WHERE unit_id=(SELECT id FROM public.units WHERE subject_id=(SELECT id FROM public.subjects WHERE slug='english') AND slug='animals') AND slug='animals'),'dog','Dog','Con chó','dashboard/english/animals/assets/dog.webp','This is a dog.',0,true) ON CONFLICT (lesson_id,slug) DO NOTHING;

INSERT INTO public.vocabulary_items(lesson_id,slug,word,meaning,image_path,example_sentence,position,is_published) VALUES ((SELECT id FROM public.lessons WHERE unit_id=(SELECT id FROM public.units WHERE subject_id=(SELECT id FROM public.subjects WHERE slug='english') AND slug='animals') AND slug='animals'),'cat','Cat','Con mèo','dashboard/english/animals/assets/cat.webp','This is a cat.',1,true) ON CONFLICT (lesson_id,slug) DO NOTHING;

INSERT INTO public.vocabulary_items(lesson_id,slug,word,meaning,image_path,example_sentence,position,is_published) VALUES ((SELECT id FROM public.lessons WHERE unit_id=(SELECT id FROM public.units WHERE subject_id=(SELECT id FROM public.subjects WHERE slug='english') AND slug='animals') AND slug='animals'),'bird','Bird','Con chim','dashboard/english/animals/assets/bird.webp','This is a bird.',2,true) ON CONFLICT (lesson_id,slug) DO NOTHING;

INSERT INTO public.vocabulary_items(lesson_id,slug,word,meaning,image_path,example_sentence,position,is_published) VALUES ((SELECT id FROM public.lessons WHERE unit_id=(SELECT id FROM public.units WHERE subject_id=(SELECT id FROM public.subjects WHERE slug='english') AND slug='animals') AND slug='animals'),'fish','Fish','Con cá','dashboard/english/animals/assets/fish.webp','This is a fish.',3,true) ON CONFLICT (lesson_id,slug) DO NOTHING;

INSERT INTO public.vocabulary_items(lesson_id,slug,word,meaning,image_path,example_sentence,position,is_published) VALUES ((SELECT id FROM public.lessons WHERE unit_id=(SELECT id FROM public.units WHERE subject_id=(SELECT id FROM public.subjects WHERE slug='english') AND slug='animals') AND slug='animals'),'rabbit','Rabbit','Con thỏ','dashboard/english/animals/assets/rabbit.webp','This is a rabbit.',4,true) ON CONFLICT (lesson_id,slug) DO NOTHING;

INSERT INTO public.vocabulary_items(lesson_id,slug,word,meaning,image_path,example_sentence,position,is_published) VALUES ((SELECT id FROM public.lessons WHERE unit_id=(SELECT id FROM public.units WHERE subject_id=(SELECT id FROM public.subjects WHERE slug='english') AND slug='animals') AND slug='animals'),'lion','Lion','Sư tử','dashboard/english/animals/assets/lion.webp','This is a lion.',5,true) ON CONFLICT (lesson_id,slug) DO NOTHING;

INSERT INTO public.vocabulary_items(lesson_id,slug,word,meaning,image_path,example_sentence,position,is_published) VALUES ((SELECT id FROM public.lessons WHERE unit_id=(SELECT id FROM public.units WHERE subject_id=(SELECT id FROM public.subjects WHERE slug='english') AND slug='animals') AND slug='animals'),'elephant','Elephant','Con voi','dashboard/english/animals/assets/elephant.webp','This is an elephant.',6,true) ON CONFLICT (lesson_id,slug) DO NOTHING;

INSERT INTO public.vocabulary_items(lesson_id,slug,word,meaning,image_path,example_sentence,position,is_published) VALUES ((SELECT id FROM public.lessons WHERE unit_id=(SELECT id FROM public.units WHERE subject_id=(SELECT id FROM public.subjects WHERE slug='english') AND slug='animals') AND slug='animals'),'monkey','Monkey','Con khỉ','dashboard/english/animals/assets/monkey.webp','This is a monkey.',7,true) ON CONFLICT (lesson_id,slug) DO NOTHING;

INSERT INTO public.vocabulary_items(lesson_id,slug,word,meaning,image_path,example_sentence,position,is_published) VALUES ((SELECT id FROM public.lessons WHERE unit_id=(SELECT id FROM public.units WHERE subject_id=(SELECT id FROM public.subjects WHERE slug='english') AND slug='animals') AND slug='animals'),'tiger','Tiger','Con hổ','dashboard/english/animals/assets/tiger.webp','This is a tiger.',8,true) ON CONFLICT (lesson_id,slug) DO NOTHING;

INSERT INTO public.vocabulary_items(lesson_id,slug,word,meaning,image_path,example_sentence,position,is_published) VALUES ((SELECT id FROM public.lessons WHERE unit_id=(SELECT id FROM public.units WHERE subject_id=(SELECT id FROM public.subjects WHERE slug='english') AND slug='animals') AND slug='animals'),'duck','Duck','Con vịt','dashboard/english/animals/assets/duck.webp','This is a duck.',9,true) ON CONFLICT (lesson_id,slug) DO NOTHING;

INSERT INTO public.units(subject_id,slug,title,description,image_path,position,is_published) VALUES ((SELECT id FROM public.subjects WHERE slug='english'),'fruit','Trái cây','Khám phá các loại trái cây đầy màu sắc.','dashboard/english/assets/topic-fruit.webp',1,true) ON CONFLICT (subject_id,slug) DO NOTHING;

INSERT INTO public.lessons(unit_id,slug,title,description,is_published) VALUES ((SELECT id FROM public.units WHERE subject_id=(SELECT id FROM public.subjects WHERE slug='english') AND slug='fruit'),'fruit','Trái cây','Khám phá các loại trái cây đầy màu sắc.',true) ON CONFLICT (unit_id,slug) DO NOTHING;

INSERT INTO public.activities(lesson_id,slug,title,kind,settings,position,is_published) VALUES ((SELECT id FROM public.lessons WHERE unit_id=(SELECT id FROM public.units WHERE subject_id=(SELECT id FROM public.subjects WHERE slug='english') AND slug='fruit') AND slug='fruit'),'learn','Học từ vựng: Trái cây','vocabulary','{"legacy_topic_id":"fruit","route":"dashboard/english/fruit/","question_count":10}'::jsonb,0,true) ON CONFLICT (lesson_id,slug,content_version) DO NOTHING;

INSERT INTO public.activities(lesson_id,slug,title,kind,settings,position,is_published) VALUES ((SELECT id FROM public.lessons WHERE unit_id=(SELECT id FROM public.units WHERE subject_id=(SELECT id FROM public.subjects WHERE slug='english') AND slug='fruit') AND slug='fruit'),'practice','Luyện tập: Trái cây','practice','{"legacy_topic_id":"fruit","route":"dashboard/english/fruit/","question_count":10}'::jsonb,1,true) ON CONFLICT (lesson_id,slug,content_version) DO NOTHING;

INSERT INTO public.activities(lesson_id,slug,title,kind,settings,position,is_published) VALUES ((SELECT id FROM public.lessons WHERE unit_id=(SELECT id FROM public.units WHERE subject_id=(SELECT id FROM public.subjects WHERE slug='english') AND slug='fruit') AND slug='fruit'),'quiz','Kiểm tra: Trái cây','quiz','{"legacy_topic_id":"fruit","route":"dashboard/english/fruit/","question_count":10}'::jsonb,2,true) ON CONFLICT (lesson_id,slug,content_version) DO NOTHING;

INSERT INTO public.vocabulary_items(lesson_id,slug,word,meaning,image_path,example_sentence,position,is_published) VALUES ((SELECT id FROM public.lessons WHERE unit_id=(SELECT id FROM public.units WHERE subject_id=(SELECT id FROM public.subjects WHERE slug='english') AND slug='fruit') AND slug='fruit'),'apple','Apple','Quả táo','dashboard/english/fruit/assets/apple.webp','This is an apple.',0,true) ON CONFLICT (lesson_id,slug) DO NOTHING;

INSERT INTO public.vocabulary_items(lesson_id,slug,word,meaning,image_path,example_sentence,position,is_published) VALUES ((SELECT id FROM public.lessons WHERE unit_id=(SELECT id FROM public.units WHERE subject_id=(SELECT id FROM public.subjects WHERE slug='english') AND slug='fruit') AND slug='fruit'),'banana','Banana','Quả chuối','dashboard/english/fruit/assets/banana.webp','This is a banana.',1,true) ON CONFLICT (lesson_id,slug) DO NOTHING;

INSERT INTO public.vocabulary_items(lesson_id,slug,word,meaning,image_path,example_sentence,position,is_published) VALUES ((SELECT id FROM public.lessons WHERE unit_id=(SELECT id FROM public.units WHERE subject_id=(SELECT id FROM public.subjects WHERE slug='english') AND slug='fruit') AND slug='fruit'),'orange','Orange','Quả cam','dashboard/english/fruit/assets/orange.webp','This is an orange.',2,true) ON CONFLICT (lesson_id,slug) DO NOTHING;

INSERT INTO public.vocabulary_items(lesson_id,slug,word,meaning,image_path,example_sentence,position,is_published) VALUES ((SELECT id FROM public.lessons WHERE unit_id=(SELECT id FROM public.units WHERE subject_id=(SELECT id FROM public.subjects WHERE slug='english') AND slug='fruit') AND slug='fruit'),'grape','Grape','Quả nho','dashboard/english/fruit/assets/grape.webp','This is a grape.',3,true) ON CONFLICT (lesson_id,slug) DO NOTHING;

INSERT INTO public.vocabulary_items(lesson_id,slug,word,meaning,image_path,example_sentence,position,is_published) VALUES ((SELECT id FROM public.lessons WHERE unit_id=(SELECT id FROM public.units WHERE subject_id=(SELECT id FROM public.subjects WHERE slug='english') AND slug='fruit') AND slug='fruit'),'mango','Mango','Quả xoài','dashboard/english/fruit/assets/mango.webp','This is a mango.',4,true) ON CONFLICT (lesson_id,slug) DO NOTHING;

INSERT INTO public.vocabulary_items(lesson_id,slug,word,meaning,image_path,example_sentence,position,is_published) VALUES ((SELECT id FROM public.lessons WHERE unit_id=(SELECT id FROM public.units WHERE subject_id=(SELECT id FROM public.subjects WHERE slug='english') AND slug='fruit') AND slug='fruit'),'watermelon','Watermelon','Quả dưa hấu','dashboard/english/fruit/assets/watermelon.webp','This is a watermelon.',5,true) ON CONFLICT (lesson_id,slug) DO NOTHING;

INSERT INTO public.vocabulary_items(lesson_id,slug,word,meaning,image_path,example_sentence,position,is_published) VALUES ((SELECT id FROM public.lessons WHERE unit_id=(SELECT id FROM public.units WHERE subject_id=(SELECT id FROM public.subjects WHERE slug='english') AND slug='fruit') AND slug='fruit'),'pineapple','Pineapple','Quả dứa','dashboard/english/fruit/assets/pineapple.webp','This is a pineapple.',6,true) ON CONFLICT (lesson_id,slug) DO NOTHING;

INSERT INTO public.vocabulary_items(lesson_id,slug,word,meaning,image_path,example_sentence,position,is_published) VALUES ((SELECT id FROM public.lessons WHERE unit_id=(SELECT id FROM public.units WHERE subject_id=(SELECT id FROM public.subjects WHERE slug='english') AND slug='fruit') AND slug='fruit'),'strawberry','Strawberry','Quả dâu tây','dashboard/english/fruit/assets/strawberry.webp','This is a strawberry.',7,true) ON CONFLICT (lesson_id,slug) DO NOTHING;

INSERT INTO public.vocabulary_items(lesson_id,slug,word,meaning,image_path,example_sentence,position,is_published) VALUES ((SELECT id FROM public.lessons WHERE unit_id=(SELECT id FROM public.units WHERE subject_id=(SELECT id FROM public.subjects WHERE slug='english') AND slug='fruit') AND slug='fruit'),'pear','Pear','Quả lê','dashboard/english/fruit/assets/pear.webp','This is a pear.',8,true) ON CONFLICT (lesson_id,slug) DO NOTHING;

INSERT INTO public.vocabulary_items(lesson_id,slug,word,meaning,image_path,example_sentence,position,is_published) VALUES ((SELECT id FROM public.lessons WHERE unit_id=(SELECT id FROM public.units WHERE subject_id=(SELECT id FROM public.subjects WHERE slug='english') AND slug='fruit') AND slug='fruit'),'peach','Peach','Quả đào','dashboard/english/fruit/assets/peach.webp','This is a peach.',9,true) ON CONFLICT (lesson_id,slug) DO NOTHING;

INSERT INTO public.units(subject_id,slug,title,description,image_path,position,is_published) VALUES ((SELECT id FROM public.subjects WHERE slug='english'),'colors','Màu sắc','Học những màu sắc thật đẹp quanh ta.','dashboard/english/assets/topic-colors.webp',2,true) ON CONFLICT (subject_id,slug) DO NOTHING;

INSERT INTO public.lessons(unit_id,slug,title,description,is_published) VALUES ((SELECT id FROM public.units WHERE subject_id=(SELECT id FROM public.subjects WHERE slug='english') AND slug='colors'),'colors','Màu sắc','Học những màu sắc thật đẹp quanh ta.',true) ON CONFLICT (unit_id,slug) DO NOTHING;

INSERT INTO public.activities(lesson_id,slug,title,kind,settings,position,is_published) VALUES ((SELECT id FROM public.lessons WHERE unit_id=(SELECT id FROM public.units WHERE subject_id=(SELECT id FROM public.subjects WHERE slug='english') AND slug='colors') AND slug='colors'),'learn','Học từ vựng: Màu sắc','vocabulary','{"legacy_topic_id":"colors","route":"dashboard/english/colors/","question_count":10}'::jsonb,0,true) ON CONFLICT (lesson_id,slug,content_version) DO NOTHING;

INSERT INTO public.activities(lesson_id,slug,title,kind,settings,position,is_published) VALUES ((SELECT id FROM public.lessons WHERE unit_id=(SELECT id FROM public.units WHERE subject_id=(SELECT id FROM public.subjects WHERE slug='english') AND slug='colors') AND slug='colors'),'practice','Luyện tập: Màu sắc','practice','{"legacy_topic_id":"colors","route":"dashboard/english/colors/","question_count":10}'::jsonb,1,true) ON CONFLICT (lesson_id,slug,content_version) DO NOTHING;

INSERT INTO public.activities(lesson_id,slug,title,kind,settings,position,is_published) VALUES ((SELECT id FROM public.lessons WHERE unit_id=(SELECT id FROM public.units WHERE subject_id=(SELECT id FROM public.subjects WHERE slug='english') AND slug='colors') AND slug='colors'),'quiz','Kiểm tra: Màu sắc','quiz','{"legacy_topic_id":"colors","route":"dashboard/english/colors/","question_count":10}'::jsonb,2,true) ON CONFLICT (lesson_id,slug,content_version) DO NOTHING;

INSERT INTO public.vocabulary_items(lesson_id,slug,word,meaning,image_path,example_sentence,position,is_published) VALUES ((SELECT id FROM public.lessons WHERE unit_id=(SELECT id FROM public.units WHERE subject_id=(SELECT id FROM public.subjects WHERE slug='english') AND slug='colors') AND slug='colors'),'red','Red','Màu đỏ','dashboard/english/colors/assets/red.webp','This color is red.',0,true) ON CONFLICT (lesson_id,slug) DO NOTHING;

INSERT INTO public.vocabulary_items(lesson_id,slug,word,meaning,image_path,example_sentence,position,is_published) VALUES ((SELECT id FROM public.lessons WHERE unit_id=(SELECT id FROM public.units WHERE subject_id=(SELECT id FROM public.subjects WHERE slug='english') AND slug='colors') AND slug='colors'),'yellow','Yellow','Màu vàng','dashboard/english/colors/assets/yellow.webp','This color is yellow.',1,true) ON CONFLICT (lesson_id,slug) DO NOTHING;

INSERT INTO public.vocabulary_items(lesson_id,slug,word,meaning,image_path,example_sentence,position,is_published) VALUES ((SELECT id FROM public.lessons WHERE unit_id=(SELECT id FROM public.units WHERE subject_id=(SELECT id FROM public.subjects WHERE slug='english') AND slug='colors') AND slug='colors'),'blue','Blue','Màu xanh dương','dashboard/english/colors/assets/blue.webp','This color is blue.',2,true) ON CONFLICT (lesson_id,slug) DO NOTHING;

INSERT INTO public.vocabulary_items(lesson_id,slug,word,meaning,image_path,example_sentence,position,is_published) VALUES ((SELECT id FROM public.lessons WHERE unit_id=(SELECT id FROM public.units WHERE subject_id=(SELECT id FROM public.subjects WHERE slug='english') AND slug='colors') AND slug='colors'),'green','Green','Màu xanh lá','dashboard/english/colors/assets/green.webp','This color is green.',3,true) ON CONFLICT (lesson_id,slug) DO NOTHING;

INSERT INTO public.vocabulary_items(lesson_id,slug,word,meaning,image_path,example_sentence,position,is_published) VALUES ((SELECT id FROM public.lessons WHERE unit_id=(SELECT id FROM public.units WHERE subject_id=(SELECT id FROM public.subjects WHERE slug='english') AND slug='colors') AND slug='colors'),'orange','Orange','Màu cam','dashboard/english/colors/assets/orange.webp','This color is orange.',4,true) ON CONFLICT (lesson_id,slug) DO NOTHING;

INSERT INTO public.vocabulary_items(lesson_id,slug,word,meaning,image_path,example_sentence,position,is_published) VALUES ((SELECT id FROM public.lessons WHERE unit_id=(SELECT id FROM public.units WHERE subject_id=(SELECT id FROM public.subjects WHERE slug='english') AND slug='colors') AND slug='colors'),'purple','Purple','Màu tím','dashboard/english/colors/assets/purple.webp','This color is purple.',5,true) ON CONFLICT (lesson_id,slug) DO NOTHING;

INSERT INTO public.vocabulary_items(lesson_id,slug,word,meaning,image_path,example_sentence,position,is_published) VALUES ((SELECT id FROM public.lessons WHERE unit_id=(SELECT id FROM public.units WHERE subject_id=(SELECT id FROM public.subjects WHERE slug='english') AND slug='colors') AND slug='colors'),'pink','Pink','Màu hồng','dashboard/english/colors/assets/pink.webp','This color is pink.',6,true) ON CONFLICT (lesson_id,slug) DO NOTHING;

INSERT INTO public.vocabulary_items(lesson_id,slug,word,meaning,image_path,example_sentence,position,is_published) VALUES ((SELECT id FROM public.lessons WHERE unit_id=(SELECT id FROM public.units WHERE subject_id=(SELECT id FROM public.subjects WHERE slug='english') AND slug='colors') AND slug='colors'),'brown','Brown','Màu nâu','dashboard/english/colors/assets/brown.webp','This color is brown.',7,true) ON CONFLICT (lesson_id,slug) DO NOTHING;

INSERT INTO public.vocabulary_items(lesson_id,slug,word,meaning,image_path,example_sentence,position,is_published) VALUES ((SELECT id FROM public.lessons WHERE unit_id=(SELECT id FROM public.units WHERE subject_id=(SELECT id FROM public.subjects WHERE slug='english') AND slug='colors') AND slug='colors'),'black','Black','Màu đen','dashboard/english/colors/assets/black.webp','This color is black.',8,true) ON CONFLICT (lesson_id,slug) DO NOTHING;

INSERT INTO public.vocabulary_items(lesson_id,slug,word,meaning,image_path,example_sentence,position,is_published) VALUES ((SELECT id FROM public.lessons WHERE unit_id=(SELECT id FROM public.units WHERE subject_id=(SELECT id FROM public.subjects WHERE slug='english') AND slug='colors') AND slug='colors'),'white','White','Màu trắng','dashboard/english/colors/assets/white.webp','This color is white.',9,true) ON CONFLICT (lesson_id,slug) DO NOTHING;

INSERT INTO public.badge_definitions(slug,title,description,image_path,criteria,is_published) VALUES ('diligent','Chăm chỉ','Hoàn thành 10 bài học bất kỳ.','dashboard/badges/assets/diligent.webp','{"metric":"lessons_completed","target":10,"unit":"bài","featured":true}'::jsonb,true) ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.badge_definitions(slug,title,description,image_path,criteria,is_published) VALUES ('vocabulary','Siêu từ vựng','Học 50 từ vựng tiếng Anh.','dashboard/badges/assets/vocabulary.webp','{"metric":"words_learned","target":50,"unit":"từ","featured":true}'::jsonb,true) ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.badge_definitions(slug,title,description,image_path,criteria,is_published) VALUES ('first-steps','Khởi đầu tốt','Hoàn thành 5 bài học đầu tiên.','dashboard/badges/assets/first-steps.webp','{"metric":"lessons_completed","target":5,"unit":"bài","featured":true}'::jsonb,true) ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.badge_definitions(slug,title,description,image_path,criteria,is_published) VALUES ('streak','Kiên trì 7 ngày','Học liên tục 7 ngày.','dashboard/badges/assets/streak.webp','{"metric":"consecutive_study_days","target":7,"unit":"ngày","featured":true}'::jsonb,true) ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.badge_definitions(slug,title,description,image_path,criteria,is_published) VALUES ('math-star','Ngôi sao Toán','Hoàn thành 20 bài tập Toán.','dashboard/badges/assets/math-star.webp','{"metric":"math_exercises_completed","target":20,"unit":"bài","featured":true}'::jsonb,true) ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.badge_definitions(slug,title,description,image_path,criteria,is_published) VALUES ('explorer','Nhà thám hiểm','Hoàn thành cả 6 chủ đề học tập.','dashboard/badges/assets/explorer.webp','{"metric":"units_completed","target":6,"unit":"chủ đề","featured":true}'::jsonb,true) ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.badge_definitions(slug,title,description,image_path,criteria,is_published) VALUES ('first-words','Những từ đầu tiên','Học 5 từ vựng đầu tiên.','dashboard/badges/assets/vocabulary.webp','{"metric":"words_learned","target":5,"unit":"từ","featured":false}'::jsonb,true) ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.badge_definitions(slug,title,description,image_path,criteria,is_published) VALUES ('first-planet','Chạm tới hành tinh','Hoàn thành chặng Toán đầu tiên.','dashboard/badges/assets/first-steps.webp','{"metric":"math_units_completed","target":1,"unit":"chặng","featured":false}'::jsonb,true) ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.badge_definitions(slug,title,description,image_path,criteria,is_published) VALUES ('reading','Bạn nhỏ ham học','Học 100 từ vựng tiếng Anh.','dashboard/badges/assets/vocabulary.webp','{"metric":"words_learned","target":100,"unit":"từ","featured":false}'::jsonb,true) ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.badge_definitions(slug,title,description,image_path,criteria,is_published) VALUES ('streak-month','Bền bỉ mỗi ngày','Học liên tục 30 ngày.','dashboard/badges/assets/streak.webp','{"metric":"consecutive_study_days","target":30,"unit":"ngày","featured":false}'::jsonb,true) ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.badge_definitions(slug,title,description,image_path,criteria,is_published) VALUES ('math-master','Nhà toán học nhí','Hoàn thành 50 bài tập Toán.','dashboard/badges/assets/math-star.webp','{"metric":"math_exercises_completed","target":50,"unit":"bài","featured":false}'::jsonb,true) ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.badge_definitions(slug,title,description,image_path,criteria,is_published) VALUES ('adventurer','Chinh phục thế giới','Hoàn thành 12 chủ đề học tập.','dashboard/badges/assets/explorer.webp','{"metric":"units_completed","target":12,"unit":"chủ đề","featured":false}'::jsonb,true) ON CONFLICT (slug) DO NOTHING;

NOTIFY pgrst, 'reload schema';

COMMIT;
