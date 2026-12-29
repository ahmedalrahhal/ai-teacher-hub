# 🎓 AI Teacher Hub

منصة تعليمية عربية (RTL) للطلاب المصريين: شرح وتلخيص بالذكاء الاصطناعي، حل واجبات من صورة، اختبارات تفاعلية، محادثة صوتية، جدول دراسي مخصّص، ولوحات تحكم للطالب والمدرسة والمعلم وولي الأمر والوزارة.


> ⚠️ **نسخة تجريبية للعرض.** البيانات محفوظة في ملف SQLite على السيرفر، وممكن تتمسح أو السيرفر يتوقف في أي وقت. متسجّلش بيانات حقيقية.

![الصفحة الرئيسية](docs/landing.png)

---

## المشروع بيعمل إيه

صفحة واحدة فيها 11 تبويب. المستخدم بيدخل على تبويب "اسأل"، بيكتب سؤاله (أو يرفع صورة واجب، أو يتكلم بالميكروفون)، وبعدين يختار واحدة من 5 عمليات:

| العملية | اللي بيحصل |
|---|---|
| شرح | شرح المفهوم خطوة بخطوة مع مثال |
| تلخيص | ملخص في نقاط قصيرة |
| أسئلة اختبار | أسئلة مع إجاباتها |
| حلّ الواجب | بيقرا صورة الواجب، وبيحل المسألة أو بيصحح إجابة الطالب ويعطيها تقييم من 10 |
| اختبار تفاعلي | 5 أسئلة اختيار من متعدد بتتصحح فورًا، وكل إجابة صح = 5 نقاط |

بعد الرد، الطالب يقدر يسمعه بصوت عالي (Text-to-Speech بالعربي)، أو ينسخه، أو يعيد المحاولة.

باقي التبويبات:

- **جدولي** — يختار الأيام والمواد وعدد الساعات والهدف (مراجعة عامة / استعداد لامتحان / تقوية مادة)، والذكاء الاصطناعي يرجّع جدول أسبوعي بفترات مذاكرة من 25 لـ 50 دقيقة، ويتحفظ على الحساب.
- **لوحتي** (طالب) — السلسلة اليومية والنقاط، آخر الأنشطة، ملخص الجدول، 10 أوسمة بتتحسب من النشاط الفعلي، وطلبات ربط أولياء الأمور (موافقة/رفض).
- **الصدارة** — ترتيب الطلاب بالنقاط، عام أو على مستوى المدرسة، مع ترتيبك أنت.
- **المدرسة** (مسؤول مدرسة) — إحصائيات المدرسة، قايمة المعلمين، وقايمة الطلاب بسلاسلهم.
- **معلم** — طلاب مدرسته مع فلتر بالصف، وقايمة "محتاجين متابعة" للطلاب اللي بقالهم 3 أيام من غير نشاط.
- **ولي أمر** — يربط حساب ابنه بالبريد، والطالب لازم يوافق؛ وبعدها يشوف السلسلة والنقاط والجدول وآخر الأنشطة.
- **الوزارة** — إجماليات على مستوى الدولة، توزيع الطلاب على الصفوف، وجدول بكل مدرسة.
- **الدروس** — 10 دروس جاهزة، والضغط على أي درس يحمّله كسياق للسؤال.
- **PDF** — صفحة "قريبًا" لميزة رفع الملفات وغرفة الاجتماع الصوتية، مع عدّاد اهتمام حقيقي في قاعدة البيانات.

![لوحة المدرسة](docs/school-dashboard.png)
![لوحة الطالب](docs/student-dashboard.png)

---

## الميزات اللي شغالة فعلًا

- تسجيل ودخول حقيقي بـ 6 أنواع حسابات (طالب، معلم، ولي أمر، مسؤول مدرسة، وزارة، شركة دروس) — bcrypt + JWT في httpOnly cookie.
- شرح / تلخيص / أسئلة / حل واجب من صورة / اختبار تفاعلي — كلهم متوصلين بـ OpenRouter.
- سلسلة يومية ونقاط وأوسمة، محفوظة على السيرفر للمستخدمين المسجّلين، وعلى localStorage للضيوف مع ترحيل تلقائي عند تسجيل الدخول.
- جدول دراسي أسبوعي مولّد بالذكاء الاصطناعي ومحفوظ لكل مستخدم.
- لوحة صدارة عامة وعلى مستوى المدرسة.
- ربط ولي الأمر بالطالب بموافقة الطالب.
- 5 لوحات تحكم: الطالب، المدرسة، المعلم، ولي الأمر، الوزارة.
- محادثة صوتية عربي/إنجليزي (Web Speech API) بذاكرة آخر 6 رسائل.
- نظام سهولة وصول كامل: تباين، تكبير خط، خط لعسر القراءة، تدرج رمادي، مؤشر كبير، مسطرة قراءة، قراءة تلقائية، سرعة القراءة، فحص الصوت العربي على الجهاز واختيار صوت معيّن، و**وضع المسح بمفتاح واحد** لذوي الإعاقة الحركية (كل عنصر بيضيء بالدور، وضغطة واحدة بتنفّذه).

## لسه مش موجود

- رفع PDF و"غرفة الاجتماع" الصوتية — صفحة تسويقية وعدّاد اهتمام بس.
- نوع حساب "شركة دروس" بيتسجّل، لكن مفيش لوحة تحكم خاصة بيه.
- مكتبة دروس حقيقية — الـ 10 دروس الموجودين بيانات ثابتة في الكود (واجهة `/api/lessons` جاهزة لتحل محلهم).
- مفيش نظام دفع ولا اشتراكات.

---

## التقنيات

| الطبقة | المستخدم |
|---|---|
| Runtime | Node.js ≥ 22 |
| Framework | Express 4 |
| قاعدة البيانات | SQLite عبر `better-sqlite3` (ملف واحد + WAL) |
| المصادقة | bcryptjs + JWT (7 أيام) في cookie باسم `ai_teacher_token` |
| الذكاء الاصطناعي | OpenRouter Chat Completions |
| الواجهة | HTML + CSS + JavaScript خام، من غير أي framework أو build step |
| النشر | Hugging Face Spaces (Docker) — سيرفر Node دائم + SQLite |

مفيش ORM ومفيش migration tool: المخطط كله في `db.js` بـ `CREATE TABLE IF NOT EXISTS`، والاستعلامات SQL مكتوبة بإيدها.

---

## التشغيل محليًا

```bash
npm install
cp env.example .env     # واملأ OPENROUTER_API_KEY و JWT_SECRET
npm start               # http://localhost:3000
```

`npm run dev` بيشغّل nodemon. مش محتاج أي خدمة خارجية غير مفتاح OpenRouter.

### متغيرات البيئة

| المتغير | إجباري | الوصف |
|---|---|---|
| `OPENROUTER_API_KEY` | ✅ | مفتاح من [openrouter.ai/keys](https://openrouter.ai/keys) |
| `JWT_SECRET` | ✅ | قيمة عشوائية طويلة. ولّدها بـ `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`. السيرفر بيرفض يشتغل في الإنتاج من غيرها |
| `AI_MODEL` | اختياري | موديل OpenRouter. الافتراضي `particle-ai/particle-1:free` (مجاني) |
| `AI_MODEL_FALLBACKS` | اختياري | موديلات احتياطية مفصولة بفاصلة، بتجرَّب بالترتيب لو الموديل الأساسي رجّع 429 أو رد فاضي. الافتراضي `nvidia/nemotron-3.5-super-vl:free,openrouter/free` |
| `PORT` | اختياري | افتراضي 3000 |
| `NODE_ENV` | اختياري | `development` أو `production` |
| `ALLOWED_ORIGIN` | اختياري | دومين الفرونت إند لو مختلف عن الباك إند في الإنتاج |

⚠️ ملف `.env` وملفات قاعدة البيانات متجاهلة في `.gitignore`. مترفعهاش.

---

## هيكل المشروع

```
├── index.html        # الواجهة كاملة (CSS مدمج + كل التبويبات + لوحة سهولة الوصول)
├── script.js         # كل منطق الواجهة: التبويبات، الـ fetch، الاختبارات، الصوت، سهولة الوصول
├── depth.css         # طبقات العمق والزجاج (بتتشال تلقائيًا لما وضع سهولة الوصول يشتغل)
├── depth.js          # بارالاكس وميل الكروت (من غير أي مكتبة خارجية)
├── a11y-extra.css    # تحسينات لوحة سهولة الوصول على الموبايل
├── server.js         # سيرفر Express + 24 endpoint + برومبتات الذكاء الاصطناعي
├── db.js             # اتصال SQLite + المخطط + migrations بسيطة
├── auth.js           # تشفير الباسورد، JWT، middlewares (attachUser / requireAuth / requireRole)
├── package.json      # الاعتماديات وأوامر التشغيل
├── env.example       # قالب متغيرات البيئة
├── Dockerfile        # صورة Docker للنشر على Hugging Face Spaces (بورت 7860)
└── docs/             # لقطات الشاشة اللي في الـ README
```

---

## لقطات

![لوحة سهولة الوصول](docs/a11y-panel.png)
![لوحة سهولة الوصول على الموبايل](docs/a11y-panel-mobile.png)
![شاشة الإجابة](docs/answer.png)

---

## واجهات الـ API

كل المسارات تحت `/api` بترجّع JSON، وأي مسار غير موجود بيرجّع `404` بـ JSON (مش صفحة HTML).

| Method | Path | الصلاحية | الوظيفة |
|---|---|---|---|
| POST | `/api/auth/register` | عام | إنشاء حساب (6 أدوار) |
| POST | `/api/auth/login` | عام | تسجيل الدخول |
| POST | `/api/auth/logout` | عام | مسح الكوكي |
| GET | `/api/auth/me` | عام | المستخدم الحالي |
| GET | `/api/schools` | عام | قايمة المدارس (لفورم التسجيل) |
| GET | `/api/school/dashboard` | مسؤول مدرسة | إحصائيات المدرسة + المعلمين + الطلاب |
| GET | `/api/teacher/dashboard` | معلم | طلاب مدرسته وأداؤهم |
| GET | `/api/parent/dashboard` | ولي أمر | بيانات الأبناء المتابَعين |
| GET | `/api/parent/links` | ولي أمر | حالة طلبات الربط |
| POST | `/api/parent/link-request` | ولي أمر | طلب ربط طالب |
| GET | `/api/student/pending-requests` | طالب | طلبات الربط المستنية |
| POST | `/api/student/respond-request` | طالب | موافقة/رفض طلب ربط |
| GET | `/api/ministry/dashboard` | وزارة | إحصائيات على مستوى الدولة |
| GET | `/api/streak` | مسجّل | السلسلة والنقاط |
| POST | `/api/streak/record` | مسجّل | تسجيل نشاط اليوم |
| POST | `/api/streak/migrate` | مسجّل | ترحيل تقدم الضيف |
| GET/POST | `/api/study-plan` | مسجّل | قراءة/حفظ الجدول |
| GET | `/api/activity` | مسجّل | آخر 20 نشاط |
| GET | `/api/badges` | مسجّل | الأوسمة المحسوبة |
| GET | `/api/leaderboard` | مسجّل | الصدارة (`?scope=global\|school`) |
| POST | `/api/quiz/submit-score` | مسجّل | نقاط الاختبار (5 أسئلة بالظبط) |
| GET | `/api/feature-interest/count` | عام | عدّاد الاهتمام بميزة |
| POST | `/api/feature-interest` | مسجّل | تسجيل الاهتمام |
| GET | `/api/lessons` | عام | مكتبة الدروس |
| POST | `/ask-ai` | عام (rate limited) | النداء الرئيسي للذكاء الاصطناعي |
| POST | `/generate-study-plan` | عام (rate limited) | توليد الجدول |
| GET | `/health` | عام | فحص الحالة |

حدود المعدّل: `/ask-ai` 20 طلب/دقيقة، `/generate-study-plan` 8 طلبات/دقيقة، مسارات الدخول 15 محاولة كل 15 دقيقة.

---

## طبقة الذكاء الاصطناعي

- **المزوّد:** OpenRouter (`https://openrouter.ai/api/v1/chat/completions`)، والنداء من السيرفر عشان المفتاح ميوصلش للمتصفح أبدًا.
- **الموديل:** `process.env.AI_MODEL` أو `particle-ai/particle-1:free` افتراضيًا — موديل مجاني عشان النسخة التجريبية متصرفش رصيد. ولو رجّع 429 أو رد فاضي، `openRouterChat` بتجرّب `AI_MODEL_FALLBACKS` بالترتيب.
- **المفتاح:** `process.env.OPENROUTER_API_KEY` عن طريق dotenv. لو مش موجود، المسارات بترجّع 503 برسالة واضحة.
- **الصور:** المتصفح بيصغّر الصورة لـ 1280px وبيعيد ترميزها JPEG بجودة 0.82 قبل الإرسال، والسيرفر بيقبل png/jpeg/webp لحد ~7MB base64.
- **البرومبتات:** مكتوبة بالعربي المصري في `server.js`:
  - `buildSystemPrompt` — برومبت لكل وضع (شرح/تلخيص/أسئلة/واجب/صوت/اختبار). وضع الواجب بيفرض سطر أول ثابت (`النوع: حل` أو `النوع: تصحيح | التقييم: X/10`) عشان الواجهة تعرف تعرض شيب التقييم. وضع الاختبار بيفرض JSON بشكل محدد (5 أسئلة، 4 اختيارات، `correctIndex`)، والسيرفر بيتحقق منه قبل ما يبعته.
  - `buildPlannerPrompt` — بيانات الطالب (الأيام، الساعات، المواد، الهدف، الأيام المتبقية للامتحان) + قواعد التوزيع + شكل JSON للجدول.

---

## النشر

المشروع شغّال أونلاين على **Hugging Face Spaces** باستخدام الـ `Dockerfile` اللي في الريبو: سيرفر Node.js كامل (تسجيل دخول حقيقي + SQLite + الذكاء الاصطناعي)، مش نسخة ثابتة.

خطوات النشر:
1. اعمل Space جديد من نوع **Docker** (Public) من [huggingface.co/new-space](https://huggingface.co/new-space).
2. ارفع ملفات المشروع على الـ Space.
3. من **Settings → Variables and secrets** ضيف `OPENROUTER_API_KEY` و`JWT_SECRET` كـ **Secrets**، و`NODE_ENV=production` كـ Variable.
4. الـ Space هيبني الصورة تلقائيًا ويشغّل `node server.js` على البورت 7860.

⚠️ **مهم:** على الخطة المجانية القرص مؤقت، فملف `database.sqlite` بيتمسح مع كل restart أو rebuild أو sleep للـ Space، وكل الحسابات والبيانات بترجع من الأول. ده مقصود في النسخة التجريبية وفيه تنبيه واضح في الصفحة. لو عايز البيانات تفضل، لازم تخزين دائم (Persistent Storage على HF) أو قاعدة بيانات مستضافة.

---

## سهولة الوصول

دي أكتر جزء متعوب فيه في المشروع، وموجود كله في لوحة واحدة (زرار ♿ في الهيدر):

تباين عالي · 3 أحجام خط · خط لعسر القراءة · تدرج رمادي · مؤشر كبير · خلفية معتمة · مسطرة قراءة بتتحرك مع الماوس · تسطير الروابط · قراءة تلقائية للرد · سرعة قراءة (بطيء/عادي/سريع) · فحص أصوات العربية على الجهاز واختيار صوت معيّن · **وضع المسح بمفتاح واحد** (Single-Switch Scanning) بثلاث سرعات، وكل الإعدادات بتتحفظ في localStorage.

---

## قبل ما تحطه في الإنتاج بجد

- غيّر `JWT_SECRET` لأي قيمة جديدة، وحدّد `ALLOWED_ORIGIN` بدل `*`.
- ضيف قرص دائم لقاعدة البيانات، أو انقلها لـ Postgres.
- النقاط بتيجي من العميل (`/api/quiz/submit-score` بيتحقق من الشكل مش من صحة الإجابات)، فلوحة الصدارة مش موثوقة تنافسيًا.
- مفيش tests ولا CI لحد دلوقتي.

---

## English summary

AI Teacher Hub is an Arabic-first (RTL) study assistant for Egyptian school students, built as one Express server serving a single-page vanilla-JS front end. It answers questions with an LLM through OpenRouter, solves or grades photographed homework, generates interactive multiple-choice quizzes, builds a personalised weekly study plan, and tracks streaks, points, badges and a leaderboard. Five role dashboards (student, school, teacher, parent, ministry) read from one SQLite file. Auth is bcrypt + a 7-day JWT in an httpOnly cookie. The accessibility layer — including a single-switch scanning mode — is the most substantial part of the front end. Deployment target: Hugging Face Spaces (Docker). The database is a local SQLite file inside the container, so a Space restart, rebuild or sleep resets all data on the free tier.

## الترخيص

MIT
