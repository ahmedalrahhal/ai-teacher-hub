/* ============================================================
   AI TEACHER HUB — script.js
   قادة مدارس الجمهورية × CSU × YLF
   ============================================================ */

// ── PARTICLES ──────────────────────────────────────────────────
(function initParticles() {
  const canvas = document.getElementById('particles-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  let W, H, particles = [];
  function resize() { W = canvas.width = window.innerWidth; H = canvas.height = window.innerHeight; }
  function random(min, max) { return Math.random() * (max - min) + min; }
  function createParticle() {
    return { x: random(0,W), y: random(0,H), r: random(1,2.5), dx: random(-0.3,0.3), dy: random(-0.5,-0.1),
      opacity: random(0.1,0.5), color: Math.random()>0.6?'#3b71ff':Math.random()>0.5?'#38d9f5':'#f0c040' };
  }
  function draw() {
    ctx.clearRect(0,0,W,H);
    particles.forEach((p,i) => {
      ctx.beginPath(); ctx.arc(p.x,p.y,p.r,0,Math.PI*2);
      ctx.fillStyle = p.color; ctx.globalAlpha = p.opacity; ctx.fill();
      p.x += p.dx; p.y += p.dy;
      if (p.y < -5) { particles[i] = createParticle(); particles[i].y = H+5; }
    });
    ctx.globalAlpha = 1;
    requestAnimationFrame(draw);
  }
  resize(); window.addEventListener('resize', resize);
  for (let i=0; i<80; i++) particles.push(createParticle());
  draw();
})();

// ── 1. LESSON DATABASE ─────────────────────────────────────────
const LESSONS_DB = [
  { id:1, grade:"7",  subject:"math",      lesson:"الجبر – المعادلات من الدرجة الأولى",   content:"المعادلة من الدرجة الأولى هي معادلة يكون فيها المجهول مرفوعاً للأس الأول. مثال: 2x + 3 = 7. لحلّها نعزل المجهول بطرح الثوابت من طرفَي المعادلة ثم القسمة على معامل المجهول." },
  { id:2, grade:"9",  subject:"science",   lesson:"قانون نيوتن الثاني – الحركة",          content:"قانون نيوتن الثاني: القوة = الكتلة × التسارع (F = m × a). كلما زادت القوة المؤثرة على جسم زاد تسارعه، وكلما زادت كتلته قلّ تسارعه بنفس القوة." },
  { id:3, grade:"10", subject:"physics",   lesson:"الكهرباء الساكنة – قانون كولوم",       content:"قانون كولوم يصف قوة التجاذب أو التنافر بين شحنتين كهربائيتين. القوة تتناسب طردياً مع حاصل ضرب الشحنتين، وعكسياً مع مربع المسافة بينهما. F = k × q1 × q2 / r²" },
  { id:4, grade:"11", subject:"chemistry", lesson:"الجدول الدوري والروابط الكيميائية",    content:"الجدول الدوري ينظّم العناصر الكيميائية حسب عددها الذري وخصائصها. الرابطة الأيونية تنشأ بين معدن وغير معدن بنقل إلكترون، أما الرابطة التساهمية فتنشأ بين غير معدنين بالمشاركة في إلكترونات." },
  { id:5, grade:"6",  subject:"arabic",    lesson:"الجملة الاسمية والفعلية",              content:"الجملة الاسمية: تبدأ باسم وتتكوّن من مبتدأ وخبر. مثال: العِلمُ نورٌ. الجملة الفعلية: تبدأ بفعل وتتكوّن من فعل وفاعل وقد يكون لها مفعول به. مثال: يدرسُ الطالبُ الدرسَ." },
  { id:6, grade:"8",  subject:"history",   lesson:"الحضارة المصرية القديمة",              content:"نشأت الحضارة المصرية القديمة على ضفاف نهر النيل منذ أكثر من 5000 سنة. تميّزت ببناء الأهرامات والمعابد وابتكار الكتابة الهيروغليفية والتقويم الشمسي ومهارات التحنيط." },
  { id:7, grade:"5",  subject:"science",   lesson:"دورة الماء في الطبيعة",               content:"تمر المياه بدورة مستمرة في الطبيعة: التبخّر من البحار والأنهار بفعل الشمس، التكاثف في الغلاف الجوي لتكوّن السحب، ثم التساقط كمطر أو ثلج، ثم التجمّع في الأنهار والبحيرات من جديد." },
  { id:8, grade:"12", subject:"math",      lesson:"التفاضل والتكامل – المشتقات",          content:"المشتقة هي معدل تغيّر دالة ما بالنسبة لمتغيّرها. مشتقة xⁿ = n·xⁿ⁻¹. تُستخدم في إيجاد أقصى قيمة وأدنى قيمة للدوال، وحساب السرعة اللحظية في الفيزياء." },
  { id:9, grade:"3",  subject:"math",      lesson:"الضرب والقسمة",                        content:"الضرب هو جمع متكرر لعدد محدد من المرات. مثال: 4 × 3 = 12. القسمة هي العملية العكسية للضرب: 12 ÷ 3 = 4. يمكن استخدام جدول الضرب لحفظ نتائج الضرب بسهولة." },
  { id:10,grade:"10", subject:"biology",   lesson:"الخلية وأجزاؤها",                      content:"الخلية هي أصغر وحدة حيّة في الكائنات الحية. تتكوّن من: غشاء خلوي يحيط بها، سيتوبلازم يملأها، نواة تحتوي على المادة الوراثية DNA، وعضيات مختلفة كالميتوكوندريا لإنتاج الطاقة." }
];

const SUBJECT_NAMES = { math:"رياضيات",science:"علوم",arabic:"لغة عربية",english:"إنجليزية",history:"تاريخ",geography:"جغرافيا",physics:"فيزياء",chemistry:"كيمياء",biology:"أحياء" };
const MODE_LABELS   = { explain:"شرح", summarize:"ملخّص", questions:"أسئلة اختبار", homework:"حلّ الواجب" };

// ── 2. ELEMENTS ────────────────────────────────────────────────
const gradeSelect     = document.getElementById('gradeSelect');
const subjectSelect   = document.getElementById('subjectSelect');
const lessonSelect    = document.getElementById('lessonSelect');
const lessonPreview   = document.getElementById('lessonPreview');
const questionInput   = document.getElementById('questionInput');
const charCount       = document.getElementById('charCount');
const voiceBtn        = document.getElementById('voiceBtn');
const explainBtn      = document.getElementById('explainBtn');
const summarizeBtn    = document.getElementById('summarizeBtn');
const questionsBtn    = document.getElementById('questionsBtn');
const homeworkBtn     = document.getElementById('homeworkBtn');
const quizBtn         = document.getElementById('quizBtn');
const responseActionsEl = document.querySelector('.response-actions');
const loadingState    = document.getElementById('loadingState');
const loadingText     = document.getElementById('loadingText');
const emptyState      = document.getElementById('emptyState');
const responseContent = document.getElementById('responseContent');
const responseBody    = document.getElementById('responseBody');
const responseBadge   = document.getElementById('responseBadge');
const errorState      = document.getElementById('errorState');
const errorMsg        = document.getElementById('errorMsg');
const retryBtn        = document.getElementById('retryBtn');
const ttsBtn          = document.getElementById('ttsBtn');
const copyBtn         = document.getElementById('copyBtn');
const toast           = document.getElementById('toast');
const simpleToggle    = document.getElementById('simpleToggle');
const a11ySwitchScanIndicator = document.getElementById('a11ySwitchScanIndicator');
const a11ySwitchScanStop      = document.getElementById('a11ySwitchScanStop');
const a11yReadingRuler    = document.getElementById('a11yReadingRuler');
const simpleOverlay   = document.getElementById('simpleOverlay');
const simpleClose     = document.getElementById('simpleClose');
const simpleContent   = document.getElementById('simpleContent');
const simpleTtsBtn    = document.getElementById('simpleTtsBtn');
const lessonsGrid     = document.getElementById('lessonsGrid');
const navPills        = document.querySelectorAll('.nav-pill');
const imageAttachPrompt = document.getElementById('imageAttachPrompt');
const imageInput       = document.getElementById('imageInput');
const imagePreview     = document.getElementById('imagePreview');
const imagePreviewThumb= document.getElementById('imagePreviewThumb');
const removeImageBtn   = document.getElementById('removeImageBtn');
const streakWidget      = document.getElementById('streakWidget');
const streakFlame       = document.getElementById('streakFlame');
const streakCountEl     = document.getElementById('streakCount');
const streakBestEl      = document.getElementById('streakBest');
const streakPointsEl    = document.getElementById('streakPoints');
const streakTodayEl     = document.getElementById('streakToday');
const streakCelebrateOverlay = document.getElementById('streakCelebrateOverlay');
const streakCelebrateEmoji   = document.getElementById('streakCelebrateEmoji');
const streakCelebrateTitle   = document.getElementById('streakCelebrateTitle');
const streakCelebrateDesc    = document.getElementById('streakCelebrateDesc');
const streakCelebrateClose   = document.getElementById('streakCelebrateClose');
const dayPillsWrap      = document.getElementById('dayPills');
const subjectPillsWrap  = document.getElementById('subjectPills');
const goalPillsWrap     = document.getElementById('goalPills');
const examDateField     = document.getElementById('examDateField');
const examDateInput     = document.getElementById('examDateInput');
const hoursPerDaySelect = document.getElementById('hoursPerDaySelect');
const generatePlanBtn   = document.getElementById('generatePlanBtn');
const plannerHint       = document.getElementById('plannerHint');
const plannerResultCard = document.getElementById('plannerResultCard');
const plannerLoadingState = document.getElementById('plannerLoadingState');
const plannerSummary    = document.getElementById('plannerSummary');
const plannerWeekGrid   = document.getElementById('plannerWeekGrid');
const plannerTips       = document.getElementById('plannerTips');
const regeneratePlanBtn = document.getElementById('regeneratePlanBtn');
const plannerFormCard   = document.getElementById('plannerFormCard');
const authLoggedOutBtn = document.getElementById('authLoggedOutBtn');
const authUserChip     = document.getElementById('authUserChip');
const authUserName     = document.getElementById('authUserName');
const authLogoutBtn    = document.getElementById('authLogoutBtn');
const authOverlay      = document.getElementById('authOverlay');
const authClose        = document.getElementById('authClose');
const authTabLogin     = document.getElementById('authTabLogin');
const authTabRegister  = document.getElementById('authTabRegister');
const loginForm        = document.getElementById('loginForm');
const registerForm     = document.getElementById('registerForm');
const loginEmail       = document.getElementById('loginEmail');
const loginPassword    = document.getElementById('loginPassword');
const loginError       = document.getElementById('loginError');
const regName          = document.getElementById('regName');
const regEmail         = document.getElementById('regEmail');
const regPassword      = document.getElementById('regPassword');
const regRole          = document.getElementById('regRole');
const regGrade         = document.getElementById('regGrade');
const regGradeWrap     = document.getElementById('regGradeWrap');
const registerError    = document.getElementById('registerError');
const regSchoolName        = document.getElementById('regSchoolName');
const regSchoolSelectWrap  = document.getElementById('regSchoolSelectWrap');
const regSchoolSelect      = document.getElementById('regSchoolSelect');
const schoolLoginCta      = document.getElementById('schoolLoginCta');
const schoolWrongRoleCta  = document.getElementById('schoolWrongRoleCta');
const schoolContent       = document.getElementById('schoolContent');
const schoolLoginBtn      = document.getElementById('schoolLoginBtn');
const schoolWelcome       = document.getElementById('schoolWelcome');
const schoolTeachersNum   = document.getElementById('schoolTeachersNum');
const schoolTeachersLabel = document.getElementById('schoolTeachersLabel');
const schoolStudentsLabel = document.getElementById('schoolStudentsLabel');
const schoolActiveLabel   = document.getElementById('schoolActiveLabel');
const schoolAvgStreakLabel= document.getElementById('schoolAvgStreakLabel');
const schoolStudentsNum   = document.getElementById('schoolStudentsNum');
const schoolActiveNum     = document.getElementById('schoolActiveNum');
const schoolAvgStreakNum  = document.getElementById('schoolAvgStreakNum');
const schoolTeachersList  = document.getElementById('schoolTeachersList');
const schoolStudentsList  = document.getElementById('schoolStudentsList');
const teacherLoginCta       = document.getElementById('teacherLoginCta');
const teacherWrongRoleCta   = document.getElementById('teacherWrongRoleCta');
const teacherNoSchoolCta    = document.getElementById('teacherNoSchoolCta');
const teacherContent        = document.getElementById('teacherContent');
const teacherLoginBtn       = document.getElementById('teacherLoginBtn');
const teacherWelcome        = document.getElementById('teacherWelcome');
const teacherStudentsNum    = document.getElementById('teacherStudentsNum');
const teacherActiveWeekNum  = document.getElementById('teacherActiveWeekNum');
const teacherAvgPointsNum   = document.getElementById('teacherAvgPointsNum');
const teacherHomeworkNum    = document.getElementById('teacherHomeworkNum');
const teacherAttentionList  = document.getElementById('teacherAttentionList');
const teacherStudentsList   = document.getElementById('teacherStudentsList');
const teacherGradeFilter    = document.getElementById('teacherGradeFilter');
const dashParentRequestsCard = document.getElementById('dashParentRequestsCard');
const dashParentRequestsList = document.getElementById('dashParentRequestsList');
const parentLoginCta      = document.getElementById('parentLoginCta');
const parentWrongRoleCta  = document.getElementById('parentWrongRoleCta');
const parentContent       = document.getElementById('parentContent');
const parentLoginBtn      = document.getElementById('parentLoginBtn');
const parentChildEmail    = document.getElementById('parentChildEmail');
const parentAddChildBtn   = document.getElementById('parentAddChildBtn');
const parentAddError      = document.getElementById('parentAddError');
const parentPendingCard   = document.getElementById('parentPendingCard');
const parentPendingList   = document.getElementById('parentPendingList');
const parentChildrenWrap  = document.getElementById('parentChildrenWrap');
const ministryLoginCta      = document.getElementById('ministryLoginCta');
const ministryWrongRoleCta  = document.getElementById('ministryWrongRoleCta');
const ministryContent       = document.getElementById('ministryContent');
const ministryLoginBtn      = document.getElementById('ministryLoginBtn');
const ministrySchoolsNum    = document.getElementById('ministrySchoolsNum');
const ministryStudentsNum   = document.getElementById('ministryStudentsNum');
const ministryTeachersNum   = document.getElementById('ministryTeachersNum');
const ministryActiveNum     = document.getElementById('ministryActiveNum');
const ministryGradeChart    = document.getElementById('ministryGradeChart');
const ministrySchoolsTable  = document.getElementById('ministrySchoolsTable');
const dashboardLoginCta = document.getElementById('dashboardLoginCta');
const dashboardContent  = document.getElementById('dashboardContent');
const dashboardLoginBtn = document.getElementById('dashboardLoginBtn');
const dashboardWelcome  = document.getElementById('dashboardWelcome');
const dashStreakNum     = document.getElementById('dashStreakNum');
const dashBestNum       = document.getElementById('dashBestNum');
const dashPointsNum     = document.getElementById('dashPointsNum');
const dashActivityNum   = document.getElementById('dashActivityNum');
const dashPlanPreview   = document.getElementById('dashPlanPreview');
const dashActivityList  = document.getElementById('dashActivityList');
const dashGoToPlannerBtn = document.getElementById('dashGoToPlannerBtn');
const dashBadgesCount   = document.getElementById('dashBadgesCount');
const dashBadgesGrid    = document.getElementById('dashBadgesGrid');
const leaderboardLoginCta = document.getElementById('leaderboardLoginCta');
const leaderboardLoginBtn = document.getElementById('leaderboardLoginBtn');
const leaderboardContent  = document.getElementById('leaderboardContent');
const lbScopeGlobal       = document.getElementById('lbScopeGlobal');
const lbScopeSchool       = document.getElementById('lbScopeSchool');
const myRankCard          = document.getElementById('myRankCard');
const myRankNum           = document.getElementById('myRankNum');
const myRankPoints        = document.getElementById('myRankPoints');
const leaderboardList     = document.getElementById('leaderboardList');
const voiceEntryBtn    = document.getElementById('voiceEntryBtn');
const voiceOverlay     = document.getElementById('voiceOverlay');
const voiceClose       = document.getElementById('voiceClose');
const voiceMessages    = document.getElementById('voiceMessages');
const voiceEmptyHint   = document.getElementById('voiceEmptyHint');
const voiceMicBtn      = document.getElementById('voiceMicBtn');
const voiceStatus      = document.getElementById('voiceStatus');
const voiceResetBtn    = document.getElementById('voiceResetBtn');
const voiceLangToggle  = document.getElementById('voiceLangToggle');
const soonInterestCount = document.getElementById('soonInterestCount');
const soonNotifyBtn     = document.getElementById('soonNotifyBtn');
const soonCtaText       = document.getElementById('soonCtaText');

let lastResponse='', lastMode='explain', retryPayload=null, isSpeaking=false, recognition=null, isSimpleMode=false;
// ذاكرة المحادثة: آخر التبادلات عشان سؤال المتابعة يتفهم في سياقه
const threadHistory=[];
function rememberTurn(q,a){ if(!q||!a) return; threadHistory.push({role:'user',content:String(q).slice(0,800)},{role:'assistant',content:String(a).slice(0,1200)}); if(threadHistory.length>16) threadHistory.splice(0,threadHistory.length-16); }
// الخيط بقى على السيرفر: لما الطالب يبدأ محادثة جديدة أو يفتح واحدة قديمة،
// تاريخ الذاكرة بتاع المحادثة اللي قبلها لازم يتفضّى، وإلا أول سؤال في المحادثة
// الجديدة يروح للموديل ومعاه سياق المحادثة القديمة.
function clearThreadHistory(){ threadHistory.length=0; }
window.__clearThreadHistory=clearThreadHistory;
let selectedThumb=null; // مصغّرة صغيرة (≈20KB) بتتحفظ مع السؤال في المحادثة
let selectedImage=null; // base64 data URL (resized) of the attached image, or null

/* سطح المحادثة بينادي على دول لما بيبدّل محادثة: الصورة والوضع وبيانات الإعادة
   مش بينقلوا لمحادثة تانية، وإلا الطالب يبعت سؤال ويجيله رد عن صورة حطها قبل كده */
window.__clearAttachment=function(){ try{ selectedImage=null; selectedThumb=null; }catch(e){}
  const pv=document.getElementById('imagePreview'), pr=document.getElementById('imageAttachPrompt'),
        th=document.getElementById('imagePreviewThumb'), inp=document.getElementById('imageInput');
  if(pv) pv.classList.add('hidden');
  if(pr) pr.classList.remove('hidden');
  if(th) th.removeAttribute('src');
  if(inp){ try{ inp.value=''; }catch(e){} }
};
window.__clearRetry=function(){ try{ retryPayload=null; }catch(e){} };
window.__resetMode=function(){ try{ lastMode='explain'; }catch(e){} };

// ── 3. TABS ────────────────────────────────────────────────────
navPills.forEach(pill => {
  pill.addEventListener('click', () => {
    const tab = pill.dataset.tab; if (!tab) return;
    navPills.forEach(p => { p.classList.remove('active'); p.removeAttribute('aria-current'); });
    pill.classList.add('active'); pill.setAttribute('aria-current', 'page');
    document.querySelectorAll('.tab-panel').forEach(p => p.classList.remove('active'));
    document.getElementById(`tab-${tab}`).classList.add('active');
    if (tab === 'lessons') renderLessonsGrid();
    if (tab === 'planner') renderSavedStudyPlan();
    if (tab === 'dashboard') renderDashboard();
    if (tab === 'leaderboard') renderLeaderboard();
    if (tab === 'pdf-soon') renderSoonPage();
    if (tab === 'school') renderSchoolDashboard();
    if (tab === 'teacher') renderTeacherDashboard();
    if (tab === 'parent') renderParentDashboard();
    if (tab === 'ministry') renderMinistryDashboard();
  });
});

// ── 3b. AUTH ───────────────────────────────────────────────────
/* الأسماء الطويلة كانت بتتقص في البيل (120px) فتضيع كلمة الدور كلها،
   فبقى الدور كلمة واحدة قصيرة تكفي مهما كان الاسم طويل */
const ROLE_LABELS = { student:'طالب', parent:'ولي أمر', teacher:'معلم', school_admin:'مدرسة', tutoring_company:'شركة دروس', ministry:'وزارة' };

let currentUser = null; // بيانات المستخدم لو مسجّل دخول، وإلا null (يبقى وضع ضيف/localStorage)

function showLoggedInHeader(user) {
  currentUser = user;
  authLoggedOutBtn.classList.add('hidden');
  authUserChip.classList.remove('hidden');
  const roleLabel = ROLE_LABELS[user.role] || user.role;
  /* الاسم هو اللي يتقص لو المساحة ضاقت، والدور يفضل مقروء دايمًا */
  const nameEl = document.createElement('span');
  nameEl.className = 'au-name';
  nameEl.textContent = user.full_name || '';
  const roleEl = document.createElement('span');
  roleEl.className = 'au-role';
  roleEl.textContent = ` · ${roleLabel}`;
  authUserName.textContent = '';
  authUserName.append(nameEl, roleEl);
  authUserName.title = `${user.full_name} · ${roleLabel}`;
  syncStreakForLoggedInUser();
  syncStudyPlanForLoggedInUser();
  if (window.A11ySync) window.A11ySync.pull();
}
function showLoggedOutHeader() {
  currentUser = null;
  authLoggedOutBtn.classList.remove('hidden');
  authUserChip.classList.add('hidden');
}

async function checkSession(retried) {
  try {
    const res = await fetch('/api/auth/me');
    /* 5xx معناها مشكلة مؤقتة في السيرفر مش إن المستخدم خرج: ما نقلبش الهيدر، ونحاول مرة تانية */
    if (res.status >= 500) { if (!retried) setTimeout(() => checkSession(true), 3000); return; }
    if (!res.ok) { showLoggedOutHeader(); return; }
    const data = await res.json();
    showLoggedInHeader(data.user);
  } catch { showLoggedOutHeader(); }
}

function openAuthModal(tab = 'login') {
  authOverlay.classList.remove('hidden');
  switchAuthTab(tab);
}
function closeAuthModal() {
  authOverlay.classList.add('hidden');
  loginError.classList.add('hidden');
  registerError.classList.add('hidden');
}
function switchAuthTab(tab) {
  const isLogin = tab === 'login';
  authTabLogin.classList.toggle('active', isLogin);
  authTabRegister.classList.toggle('active', !isLogin);
  loginForm.classList.toggle('hidden', !isLogin);
  registerForm.classList.toggle('hidden', isLogin);
}

authLoggedOutBtn.addEventListener('click', () => openAuthModal('login'));
authClose.addEventListener('click', closeAuthModal);
authOverlay.addEventListener('click', (e) => { if (e.target === authOverlay) closeAuthModal(); });
authTabLogin.addEventListener('click', () => switchAuthTab('login'));
authTabRegister.addEventListener('click', () => { switchAuthTab('register'); loadSchoolsList(); });
regRole.addEventListener('change', () => updateRegFieldsVisibility());

function updateRegFieldsVisibility() {
  const role = regRole.value;
  regGradeWrap.classList.toggle('hidden', role !== 'student');
  regSchoolName.classList.toggle('hidden', role !== 'school_admin');
  regSchoolSelectWrap.classList.toggle('hidden', !(role === 'student' || role === 'teacher'));
}
updateRegFieldsVisibility(); // الدور الافتراضي "طالب"

let schoolsListLoaded = false;
async function loadSchoolsList() {
  if (schoolsListLoaded) return;
  /* رسالة الفشل جوه بلوك المدرسة نفسها، عشان تختفي وتظهر معاه حسب الدور */
  let errHost = document.getElementById('regSchoolsErrorHost');
  if (!errHost && regSchoolSelectWrap) {
    errHost = document.createElement('div');
    errHost.id = 'regSchoolsErrorHost';
    regSchoolSelectWrap.appendChild(errHost);
  }
  clearDashError(errHost);
  try {
    const res = await fetch('/api/schools');
    if (!res.ok) throw new Error(`خطأ من الخادم (${res.status})`);
    const data = await res.json();
    (data.schools || []).forEach(s => {
      const opt = document.createElement('option');
      opt.value = s.id; opt.textContent = s.name;
      regSchoolSelect.appendChild(opt);
    });
    schoolsListLoaded = true;
  } catch (err) {
    /* قايمة فاضية معناها "مفيش مدارس" للطالب، وهي مش كده: الطلب هو اللي وقع */
    showDashError(errHost, err.message, loadSchoolsList);
  }
}

loginForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  loginError.classList.add('hidden');
  const submitBtn = loginForm.querySelector('button[type="submit"]');
  submitBtn.disabled = true;
  try {
    const res = await fetch('/api/auth/login', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: loginEmail.value.trim(), password: loginPassword.value })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'حصل خطأ، حاول تاني');
    showLoggedInHeader(data.user);
    closeAuthModal();
    showToast(`أهلاً بيك يا ${data.user.full_name} `, 'success');
    loginForm.reset();
  } catch (err) {
    loginError.textContent = err.message;
    loginError.classList.remove('hidden');
  } finally { submitBtn.disabled = false; }
});

registerForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  registerError.classList.add('hidden');
  const submitBtn = registerForm.querySelector('button[type="submit"]');
  submitBtn.disabled = true;
  try {
    const res = await fetch('/api/auth/register', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        full_name: regName.value.trim(), email: regEmail.value.trim(),
        password: regPassword.value, role: regRole.value,
        grade: regRole.value === 'student' ? regGrade.value : null,
        school_name: regRole.value === 'school_admin' ? regSchoolName.value.trim() : null,
        school_id: (regRole.value === 'student' || regRole.value === 'teacher') ? (regSchoolSelect.value || null) : null
      })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'حصل خطأ، حاول تاني');
    showLoggedInHeader(data.user);
    closeAuthModal();
    showToast(`تم إنشاء الحساب بنجاح، أهلاً بيك يا ${data.user.full_name} `, 'success');
    registerForm.reset();
    updateRegFieldsVisibility();
  } catch (err) {
    registerError.textContent = err.message;
    registerError.classList.remove('hidden');
  } finally { submitBtn.disabled = false; }
});

authLogoutBtn.addEventListener('click', async () => {
  try { await fetch('/api/auth/logout', { method: 'POST' }); } catch {}
  showLoggedOutHeader();
  initStreak();
  if (document.getElementById('tab-planner').classList.contains('active')) renderSavedStudyPlan();
  showToast('تم تسجيل الخروج', '');
});

checkSession();

// ── 4. LESSON SELECTORS ────────────────────────────────────────
function populateLessons() {
  const grade=gradeSelect.value, subject=subjectSelect.value;
  lessonSelect.innerHTML = '<option value="">اختر الدرس</option>';
  lessonPreview.classList.add('hidden');
  if (!grade && !subject) return;
  LESSONS_DB.filter(l=>(!grade||l.grade===grade)&&(!subject||l.subject===subject)).forEach(l=>{
    const opt=document.createElement('option'); opt.value=l.id; opt.textContent=l.lesson; lessonSelect.appendChild(opt);
  });
}

gradeSelect.addEventListener('change', populateLessons);
subjectSelect.addEventListener('change', populateLessons);
lessonSelect.addEventListener('change', () => {
  const id=parseInt(lessonSelect.value); if(!id){lessonPreview.classList.add('hidden');return;}
  const lesson=LESSONS_DB.find(l=>l.id===id);
  if(lesson){lessonPreview.innerHTML=`<strong> ${lesson.lesson}</strong>${lesson.content}`;lessonPreview.classList.remove('hidden');}
});

// ── 5. CHAR COUNT ──────────────────────────────────────────────
questionInput.addEventListener('input', () => {
  const len=questionInput.value.length;
  charCount.textContent=`${len} / 500 حرف`;
  charCount.classList.toggle('warn', len>450);
});

// ── 6. VOICE INPUT ─────────────────────────────────────────────
function initVoice() {
  const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
  if(!SR){voiceBtn.style.opacity='0.4';voiceBtn.style.cursor='not-allowed';return;}
  recognition=new SR(); recognition.lang='ar-EG'; recognition.continuous=false; recognition.interimResults=false;
  recognition.onresult=e=>{questionInput.value=e.results[0][0].transcript;questionInput.dispatchEvent(new Event('input'));showToast(' تم التعرف على صوتك','success');};
  recognition.onerror=()=>{voiceBtn.classList.remove('recording');showToast(' لم يتم التعرف على الصوت','error');};
  recognition.onend=()=>voiceBtn.classList.remove('recording');
  voiceBtn.addEventListener('click',()=>{
    if(voiceBtn.classList.contains('recording')){recognition.stop();voiceBtn.classList.remove('recording');}
    else{recognition.start();voiceBtn.classList.add('recording');showToast(' استمر في الكلام…','');}
  });
}
initVoice();

// ── 6b. IMAGE ATTACHMENT ────────────────────────────────────────
const MAX_IMAGE_DIMENSION = 1280;   // longest side after resize (px)
const IMAGE_JPEG_QUALITY  = 0.82;
const MAX_RAW_IMAGE_MB    = 8;      // reject originals bigger than this before we even try to resize
let pendingAutoSubmitMode = null;   // لو الصورة اتطلبت من زرار "حلّ الواجب"، نبعت السؤال أوتوماتيك بعد اختيارها

imageAttachPrompt.addEventListener('click', () => imageInput.click());

imageInput.addEventListener('change', async () => {
  const file = imageInput.files && imageInput.files[0];
  imageInput.value = ''; // allow re-selecting the same file later
  if (!file) { pendingAutoSubmitMode = null; return; }

  if (!/^image\/(png|jpe?g|webp)$/.test(file.type)) {
    showToast(' الصورة لازم تكون PNG أو JPG أو WEBP', 'error');
    pendingAutoSubmitMode = null;
    return;
  }
  if (file.size > MAX_RAW_IMAGE_MB * 1024 * 1024) {
    showToast(` حجم الصورة كبير جداً (الحد الأقصى ${MAX_RAW_IMAGE_MB}MB)`, 'error');
    pendingAutoSubmitMode = null;
    return;
  }

  try {
    const resizedDataUrl = await resizeImageFile(file, MAX_IMAGE_DIMENSION, IMAGE_JPEG_QUALITY);
    selectedImage = resizedDataUrl;
    selectedThumb = null;
    makeThumb(resizedDataUrl).then(t => { if (selectedImage === resizedDataUrl) selectedThumb = t; });
    imagePreviewThumb.src = resizedDataUrl;
    imageAttachPrompt.classList.add('hidden');
    imagePreview.classList.remove('hidden');
    showToast(' تم إرفاق الصورة', 'success');

    if (pendingAutoSubmitMode) {
      const modeToRun = pendingAutoSubmitMode;
      pendingAutoSubmitMode = null;
      askAI(modeToRun);
    }
  } catch (err) {
    pendingAutoSubmitMode = null;
    showToast('تعذّر معالجة الصورة، جرّب صورة تانية', 'error');
  }
});

removeImageBtn.addEventListener('click', () => {
  selectedImage = null; selectedThumb = null;
  imagePreviewThumb.src = '';
  imagePreview.classList.add('hidden');
  imageAttachPrompt.classList.remove('hidden');
});

// مصغّرة للمحادثة: أطول ضلع 320 وجودة تنزل لحد ما الحجم يدخل تحت 20KB. لو مدخلتش ترجع null والسؤال يتحفظ من غيرها
function makeThumb(dataUrl) {
  return new Promise(resolve => {
    const img = new Image();
    img.onerror = () => resolve(null);
    img.onload = () => {
      try {
        for (const dim of [320, 240]) {
          const scale = Math.min(1, dim / Math.max(img.width, img.height));
          const c = document.createElement('canvas');
          c.width = Math.max(1, Math.round(img.width * scale)); c.height = Math.max(1, Math.round(img.height * scale));
          c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
          for (const q of [0.6, 0.45, 0.3]) {
            const out = c.toDataURL('image/jpeg', q);
            if (out.length <= 20000) return resolve(out);
          }
        }
      } catch (e) {}
      resolve(null);
    };
    img.src = dataUrl;
  });
}

// يصغّر الصورة على المتصفح قبل الإرسال عشان يقلل حجم الـ payload ويسرّع الرفع
function resizeImageFile(file, maxDim, quality) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('read-failed'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('decode-failed'));
      img.onload = () => {
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          const scale = maxDim / Math.max(width, height);
          width = Math.round(width * scale);
          height = Math.round(height * scale);
        }
        const canvas = document.createElement('canvas');
        canvas.width = width; canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

// ── 6c. STREAK SYSTEM (localStorage-based, no backend DB yet) ──
const STREAK_STORAGE_KEY = 'aiTeacherStreak';
const STREAK_MILESTONES  = [3, 7, 14, 30, 60, 100];
const POINTS_PER_ACTIVITY = 10;

function todayStr(d = new Date()) {
  // YYYY-MM-DD بالتوقيت المحلي للمتصفح
  const y = d.getFullYear(), m = String(d.getMonth()+1).padStart(2,'0'), day = String(d.getDate()).padStart(2,'0');
  return `${y}-${m}-${day}`;
}

function daysBetween(dateStrA, dateStrB) {
  const a = new Date(dateStrA + 'T00:00:00');
  const b = new Date(dateStrB + 'T00:00:00');
  return Math.round((b - a) / 86400000);
}

function loadStreak() {
  try {
    const raw = localStorage.getItem(STREAK_STORAGE_KEY);
    if (!raw) return { currentStreak: 0, longestStreak: 0, lastActivityDate: null, points: 0 };
    const parsed = JSON.parse(raw);
    return {
      currentStreak: parsed.currentStreak || 0,
      longestStreak: parsed.longestStreak || 0,
      lastActivityDate: parsed.lastActivityDate || null,
      points: parsed.points || 0
    };
  } catch { return { currentStreak: 0, longestStreak: 0, lastActivityDate: null, points: 0 }; }
}

function saveStreak(data) {
  try { localStorage.setItem(STREAK_STORAGE_KEY, JSON.stringify(data)); } catch {}
}

function renderStreak(data, didToday) {
  streakCountEl.textContent = data.currentStreak;
  streakBestEl.textContent  = data.longestStreak;
  streakPointsEl.textContent = data.points;
  streakWidget.classList.toggle('active', data.currentStreak > 0);
  streakTodayEl.textContent = didToday
    ? ' سجّلت النهاردة'
    : (data.currentStreak > 0 ? 'اسأل سؤال النهاردة عشان متكسرش السلسلة' : 'اسأل سؤال النهاردة وابدأ سلسلتك');
}

// بيتنادى مرة واحدة لما الصفحة تفتح (وضع ضيف)، وبعد تسجيل الخروج للرجوع لوضع الضيف
function initStreak() {
  if (currentUser) return; // المستخدم المسجّل بياخد بياناته من السيرفر عبر syncStreakForLoggedInUser
  const data = loadStreak();
  if (data.lastActivityDate) {
    const gap = daysBetween(data.lastActivityDate, todayStr());
    if (gap >= 2) { data.currentStreak = 0; saveStreak(data); } // فات يوم أو أكتر من غير نشاط
  }
  renderStreak(data, data.lastActivityDate === todayStr());
}

// بيتنادى لما المستخدم يسجّل دخول/يعمل حساب: يرحّل تقدم الضيف (لو موجود) ويجيب بيانات السيرفر
async function syncStreakForLoggedInUser() {
  try {
    const localData = loadStreak();
    if (localData.points > 0 || localData.currentStreak > 0) {
      await fetch('/api/streak/migrate', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(localData)
      });
    }
    const res = await fetch('/api/streak');
    if (!res.ok) throw new Error(`خطأ من الخادم (${res.status})`);
    const data = await res.json();
    renderStreak({ currentStreak: data.currentStreak, longestStreak: data.longestStreak, points: data.points }, data.didToday);
    localStorage.removeItem(STREAK_STORAGE_KEY); // بقت البيانات على الحساب، مفيش داعي للنسخة المحلية
  } catch (err) {
    /* صفر مش نتيجة: لو الطلب وقع، الأرقام بتتشال وبيتقال إننا مش عارفين،
       بدل ما "٠ يوم متتالي" تتقرا كأنها تقدمه الحقيقي */
    ['streakCount', 'streakBest', 'streakPoints'].forEach(function (id) {
      const el = document.getElementById(id);
      if (el) el.textContent = '—';
    });
    appendBlockError(document.getElementById('streakCount'), 'مقدرناش نجيب تقدمك دلوقتي.', syncStreakForLoggedInUser);
  }
}

// بيتنادى بعد كل رد ناجح من الـ AI
async function recordStreakActivity() {
  if (currentUser) {
    try {
      const res = await fetch('/api/streak/record', { method: 'POST' });
      /* رد فاشل كان بيترسم كأرقام حقيقية: "يوم undefined متتالي" وصفر مكان النقاط */
      if (!res.ok) throw new Error('streak record failed');
      const data = await res.json();
      if (typeof data.currentStreak !== 'number') throw new Error('bad streak payload');
      renderStreak({ currentStreak: data.currentStreak, longestStreak: data.longestStreak, points: data.points }, true);
      if (data.milestone) showStreakCelebration(data.milestone);
      else if (!data.alreadyToday) showToast(` يوم ${data.currentStreak} متتالي! استمر`, 'success');
    } catch {}
    return;
  }

  const data = loadStreak();
  const today = todayStr();

  if (data.lastActivityDate === today) {
    // اتسجل النهاردة بالفعل، بس بنزود نقاط المشاركة
    data.points += POINTS_PER_ACTIVITY;
    saveStreak(data);
    renderStreak(data, true);
    return;
  }

  const gap = data.lastActivityDate ? daysBetween(data.lastActivityDate, today) : null;
  const wasStreakBefore = data.currentStreak;

  if (gap === 1) {
    data.currentStreak += 1; // كمّل يوم
  } else {
    data.currentStreak = 1; // أول نشاط، أو السلسلة كانت اتكسرت
  }
  data.longestStreak = Math.max(data.longestStreak, data.currentStreak);
  data.points += POINTS_PER_ACTIVITY;
  data.lastActivityDate = today;
  saveStreak(data);
  renderStreak(data, true);

  if (STREAK_MILESTONES.includes(data.currentStreak)) {
    showStreakCelebration(data.currentStreak);
  } else if (data.currentStreak > wasStreakBefore) {
    showToast(` يوم ${data.currentStreak} متتالي! استمر`, 'success');
  }
}

function showStreakCelebration(streakDays) {
  const messages = {
    3:  { emoji:'', title:'سلسلة 3 أيام!', desc:'بداية قوية! الاستمرارية هي سر التفوق، كمّل كده' },
    7:  { emoji:'', title:'أسبوع كامل!', desc:'أسبوع متواصل من المذاكرة، أنت فعلاً مجتهد' },
    14: { emoji:'', title:'أسبوعين متتاليين!', desc:'الانضباط ده هيوصلك بعيد، افتخر بنفسك' },
    30: { emoji:'', title:'شهر كامل بدون انقطاع!', desc:'ده إنجاز حقيقي — أنت بقيت من نجوم المذاكرة' },
    60: { emoji:'', title:'شهرين متتاليين!', desc:'استمراريتك أصبحت عادة، استمر في التميّز' },
    100:{ emoji:'', title:'100 يوم متتالي!!', desc:'إنجاز أسطوري — إنت قدوة لأي طالب تاني' }
  };
  const m = messages[streakDays] || { emoji:'', title:`سلسلة ${streakDays} يوم!`, desc:'استمر كده' };
  streakCelebrateEmoji.textContent = m.emoji;
  streakCelebrateTitle.textContent = m.title;
  streakCelebrateDesc.textContent  = m.desc;
  streakCelebrateOverlay.classList.remove('hidden');
  streakWidget.classList.add('milestone');
  setTimeout(()=>streakWidget.classList.remove('milestone'), 700);
}

streakCelebrateClose.addEventListener('click', () => {
  streakCelebrateOverlay.classList.add('hidden');
});

initStreak();

// ── 6d. STUDY PLANNER ────────────────────────────────────────────
const STUDY_PLAN_STORAGE_KEY = 'aiTeacherStudyPlan';
let selectedGoal = 'general';

function togglePillGroup(wrap, selector, multi = true) {
  wrap.querySelectorAll(selector).forEach(pill => {
    pill.addEventListener('click', () => {
      if (multi) {
        pill.classList.toggle('active');
      } else {
        wrap.querySelectorAll(selector).forEach(p => p.classList.remove('active'));
        pill.classList.add('active');
      }
      if (wrap === goalPillsWrap) {
        selectedGoal = pill.dataset.goal;
        examDateField.style.display = (selectedGoal === 'exam') ? 'block' : 'none';
      }
    });
  });
}
togglePillGroup(dayPillsWrap, '.day-pill', true);
togglePillGroup(subjectPillsWrap, '.day-pill', true);
togglePillGroup(goalPillsWrap, '.goal-pill', false);
examDateField.style.display = 'none'; // مبيّن بس لو اختار "استعداد لامتحان"

function getSelectedValues(wrap, dataAttr) {
  return Array.from(wrap.querySelectorAll('.active')).map(p => p.dataset[dataAttr]);
}

async function generateStudyPlan() {
  const availableDays = getSelectedValues(dayPillsWrap, 'day');
  const subjects = getSelectedValues(subjectPillsWrap, 'subject');
  const hoursPerDay = hoursPerDaySelect.value;
  const examDate = (selectedGoal === 'exam' && examDateInput.value) ? examDateInput.value : null;

  if (availableDays.length === 0) { showToast(' اختار يوم واحد على الأقل', 'error'); return; }
  if (subjects.length === 0) { showToast(' اختار مادة واحدة على الأقل', 'error'); return; }

  generatePlanBtn.disabled = true;
  plannerResultCard.classList.remove('hidden');
  plannerLoadingState.classList.remove('hidden');
  plannerSummary.innerHTML = ''; plannerWeekGrid.innerHTML = ''; plannerTips.innerHTML = '';
  plannerResultCard.scrollIntoView({ behavior: 'smooth', block: 'start' });

  try {
    const res = await fetch('/generate-study-plan', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ availableDays, hoursPerDay, subjects, examDate, goal: selectedGoal })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || `خطأ من الخادم (${res.status})`);

    /* الخطة بتترسم مهما حصل: لو الحفظ بس هو اللي فشل، الطالب يشوف جدوله
       ويتقاله إنه مش متسجل، بدل ما يخسر الجدول عشان الحفظ وقع */
    let saveErr = null;
    try { await saveStudyPlan(data.plan); } catch (err) { saveErr = err; }
    renderStudyPlan(data.plan);
    recordStreakActivity();
    if (saveErr) showToast(' جدولك اتظبط بس مش اتسجل على حسابك — جرّب تحفظه تاني', 'error');
    else showToast(' جدولك جاهز!', 'success');
  } catch (err) {
    plannerSummary.innerHTML = `<p style="color:var(--terra-l)"> ${err.message || 'حصل خطأ، حاول تاني'}</p>`;
    showToast(err.message || 'حصل خطأ، حاول تاني', 'error');
  } finally {
    plannerLoadingState.classList.add('hidden');
    generatePlanBtn.disabled = false;
  }
}

async function saveStudyPlan(plan) {
  /* بترمي لو الحفظ فشل: النداء اللي فوق هو اللي بيقول للطالب، لأن الخطة نفسها
     بتترسم على الشاشة في الحالتين */
  if (currentUser) {
    const res = await fetch('/api/study-plan', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ plan })
    });
    if (!res.ok) throw new Error(`خطأ من الخادم (${res.status})`);
    return;
  }
  try {
    localStorage.setItem(STUDY_PLAN_STORAGE_KEY, JSON.stringify(plan));
  } catch (err) {
    throw new Error('مقدرناش نحفظ الخطة على الجهاز');
  }
}

async function renderSavedStudyPlan() {
  /* البانر بيتحط فوق الكارت مش جواه: الكارت ده فيه عناصر بيترسم عليها الخطة */
  const errHost = ensureDashErrorHost('plannerErrorHost', plannerResultCard);
  clearDashError(errHost);
  if (currentUser) {
    try {
      const res = await fetch('/api/study-plan');
      if (!res.ok) throw new Error(`خطأ من الخادم (${res.status})`);
      const data = await res.json();
      if (data.plan) { plannerResultCard.classList.remove('hidden'); renderStudyPlan(data.plan); }
      else plannerResultCard.classList.add('hidden');
    } catch (err) {
      /* خطة محفوظة مش ظاهرة ≠ مفيش خطة: لو الطلب فشل بنقول كده ونعرض إعادة المحاولة */
      plannerResultCard.classList.add('hidden');
      showDashError(errHost, err.message, renderSavedStudyPlan);
    }
    return;
  }
  try {
    const raw = localStorage.getItem(STUDY_PLAN_STORAGE_KEY);
    if (!raw) { plannerResultCard.classList.add('hidden'); return; }
    const plan = JSON.parse(raw);
    plannerResultCard.classList.remove('hidden');
    renderStudyPlan(plan);
  } catch (err) {
    plannerResultCard.classList.add('hidden');
    showDashError(errHost, 'الخطة المحفوظة على الجهاز تالفة أو مش مقروءة.', renderSavedStudyPlan);
  }
}

// بيتنادى لما المستخدم يسجّل دخول: لو مفيش جدول محفوظ على حسابه وفيه جدول ضيف محلي، يرحّله
async function syncStudyPlanForLoggedInUser() {
  try {
    const raw = localStorage.getItem(STUDY_PLAN_STORAGE_KEY);
    const res = await fetch('/api/study-plan');
    if (!res.ok) throw new Error('study plan read failed');
    const data = await res.json();
    if (!data.plan && raw) {
      const localPlan = JSON.parse(raw);
      const up = await fetch('/api/study-plan', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ plan: localPlan })
      });
      /* النسخة المحلية كانت بتتشال حتى لو الرفع فشل، فيضيع جدول الضيف */
      if (!up.ok) throw new Error('study plan upload failed');
    }
    localStorage.removeItem(STUDY_PLAN_STORAGE_KEY);
  } catch {}
}

function renderStudyPlan(plan) {
  plannerSummary.textContent = plan.summary || '';

  // الجدول بيترسم كجدول HTML حقيقي: عمود للوقت والمادة والمهمة، وكل يوم ليه باند
  const subjectClass = (name) => {
    const key = String(name || '').trim();
    let h = 0;
    for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) % 997;
    return 'subj-' + (h % 6);
  };

  const planRows = (plan.days || []).map(day => {
    const dayName = escapeHtml(day.day || '');
    const blocks = (day.blocks || []).filter(b => b && (b.time || b.subject || b.task));
    const band = `<tr class="plan-day-band"><th scope="colgroup" colspan="3">
        <span class="plan-day-name">${dayName}</span>
        <span class="plan-day-count">${blocks.length ? arCount(blocks.length, ['حصة', 'حصتين', 'حصص', 'حصة']) : 'راحة'}</span>
      </th></tr>`;
    if (!blocks.length) {
      return band + `<tr class="plan-rest">
        <td class="plan-time" data-label="الوقت">—</td>
        <td class="plan-subject" data-label="المادة">راحة</td>
        <td class="plan-task" data-label="المهمة">يوم راحة، مفيش مهام</td>
      </tr>`;
    }
    return band + blocks.map(b => `<tr>
        <td class="plan-time" data-label="الوقت"><span class="plan-time-chip">${escapeHtml(b.time || '—')}</span></td>
        <td class="plan-subject" data-label="المادة"><span class="plan-subj-dot ${subjectClass(b.subject)}"></span>${escapeHtml(b.subject || '—')}</td>
        <td class="plan-task" data-label="المهمة">${escapeHtml(b.task || '—')}</td>
      </tr>`).join('');
  }).join('');

  const printDate = new Date().toLocaleDateString('ar-EG', { year: 'numeric', month: 'long', day: 'numeric' });
  plannerWeekGrid.innerHTML = `
    <div class="plan-table-wrap">
      <div class="plan-print-head">
        <h1>الجدول الدراسي الأسبوعي</h1>
        <p>AI Teacher Hub — اتحاد طلاب مدارس محافظة القاهرة · ${escapeHtml(printDate)}</p>
      </div>
      <table class="plan-table">
        <caption>الجدول الدراسي الأسبوعي: الوقت والمادة والمهمة</caption>
        <thead>
          <tr>
            <th scope="col">الوقت</th>
            <th scope="col">المادة</th>
            <th scope="col">المهمة</th>
          </tr>
        </thead>
        <tbody>${planRows || '<tr><td class="plan-task" colspan="3">مفيش مهام في الجدول ده.</td></tr>'}</tbody>
      </table>
    </div>`;

  const pdfBtn = document.getElementById('planPdfBtn');
  if (pdfBtn && !pdfBtn.dataset.bound) {
    pdfBtn.dataset.bound = '1';
    pdfBtn.addEventListener('click', () => {
      // بنبني نسخة طباعة نضيفة فيها الجدول بس، وبعدين نفتح نافذة الطباعة
      const wrap = plannerWeekGrid.querySelector('.plan-table-wrap');
      if (!wrap) { showToast('مفيش جدول للطباعة', 'error'); return; }
      const prevTitle = document.title;
      const root = document.createElement('div');
      root.id = 'printRoot';
      root.setAttribute('dir', 'rtl');
      root.appendChild(wrap.cloneNode(true));
      document.body.appendChild(root);
      document.title = 'الجدول الدراسي';
      document.body.classList.add('printing-plan');

      let restored = false;
      const restore = () => {
        if (restored) return;
        restored = true;
        document.body.classList.remove('printing-plan');
        document.title = prevTitle;
        if (root.parentNode) root.parentNode.removeChild(root);
        window.removeEventListener('afterprint', restore);
      };
      window.addEventListener('afterprint', restore);
      setTimeout(() => {
        try { window.print(); } catch (e) { restore(); }
        setTimeout(restore, 1500);
      }, 60);
    });
  }

  plannerTips.innerHTML = (plan.tips && plan.tips.length)
    ? `<div class="planner-tips-title">نصايح سريعة</div>` + plan.tips.map(t => `<div class="planner-tip">${escapeHtml(t)}</div>`).join('')
    : '';
}

function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

/* الأرقام مع الأسماء: العربي بيفرّق بين المفرد والمثنى والجمع،
   و"3 حصة" و"2 أيام" هو أكتر حاجة بتخلّي الموقع يبان مترجم بالآلة. */
function arPlural(n, forms) {
  const v = Math.abs(Number(n) || 0);
  if (v === 1) return forms[0];
  if (v === 2) return forms[1];
  if (v >= 3 && v <= 10) return forms[2];
  return forms[3];
}
function arCount(n, forms) {
  const v = Math.abs(Number(n) || 0);
  if (v === 2) return forms[1];               /* الاتنين بيتقالوا من غير رقم */
  return v + ' ' + arPlural(v, forms);
}

/* بطاقة إحصائية: الخانة الكبيرة فيها العدد بس، والاسم الصغير تحتها هو التصنيف.
   العدد نفسه بيتفق مع الاسم: معلمان، 3 معلمين، 11 معلمًا، ولا معلمين. */
function arStatBig(n, forms, zeroText) {
  const v = Math.abs(Number(n) || 0);
  if (v === 0) return zeroText || ('لا ' + forms[2]);
  if (v === 1) return '1 ' + forms[0];
  if (v === 2) return forms[1];
  if (v <= 10) return v + ' ' + forms[2];
  return v + ' ' + forms[3];
}

/* الرقم الطويل بياخد مقاس أصغر عشان يفضل على سطر واحد في الخانة */
function setStatNum(el, text) {
  if (!el) return;
  el.textContent = text;
  el.classList.toggle('is-long', String(text).length > 5);
}

/* لو الطلب فشل مبنعرضش لوحة أصفار: بنعرض رسالة وزرار يحاول تاني */
function ensureDashErrorHost(id, beforeEl) {
  let host = document.getElementById(id);
  if (!host) {
    host = document.createElement('div');
    host.id = id;
    host.className = 'hidden';
    if (beforeEl && beforeEl.parentNode) beforeEl.parentNode.insertBefore(host, beforeEl);
    else return null;
  }
  return host;
}
function showDashError(host, message, retry) {
  if (!host) return;
  host.innerHTML = '<div class="dash-error" role="alert">'
    + '<div class="dash-error-title">مقدرناش نجيب بياناتك</div>'
    + '<div class="dash-error-sub">' + escapeHtml(message || 'حصل خطأ في الاتصال، جرّب تاني.') + '</div>'
    + '<button type="button" class="dash-error-retry">حاول تاني</button>'
    + '</div>';
  host.classList.remove('hidden');
  const btn = host.querySelector('.dash-error-retry');
  if (btn && typeof retry === 'function') {
    btn.addEventListener('click', () => { host.classList.add('hidden'); host.innerHTML = ''; retry(); });
  }
}
function clearDashError(host) {
  if (!host) return;
  host.classList.add('hidden');
  host.innerHTML = '';
}

/* خطأ في كارت واحد جوه الصفحة: الكارت بيقول إنه مش عارف يجيب بياناته،
   بدل ما يفضل فيه صفر أو فراغ يشبه نتيجة حقيقية */
function showBlockError(el, message, retry) {
  if (!el) return;
  el.innerHTML = '<p class="block-error">' + escapeHtml(message || 'مقدرناش نجيب البيانات دي.') +
    ' <button type="button" class="block-error-retry">حاول تاني</button></p>';
  const b = el.querySelector('.block-error-retry');
  if (b && typeof retry === 'function') b.addEventListener('click', () => { el.innerHTML = ''; retry(); });
}

/* نفس الفكرة بس من غير ما نمسح محتوى العنصر: بنحط السطر جنبه،
   عشان عناصر الكارت تفضل موجودة والتحديث بعد كده يشتغل عليها */
function appendBlockError(el, message, retry) {
  if (!el || !el.parentNode) return;
  /* السطر بيتحط في آخر الكارت مش بين الخانات، عشان شبكة الأرقام تفضل زي ما هي */
  const host = el.closest('.dstat-card, .card') || el.parentNode;
  let p = host.querySelector('.block-error[data-inline]');
  if (!p) {
    p = document.createElement('p');
    p.className = 'block-error';
    p.setAttribute('data-inline', '1');
    host.appendChild(p);
  }
  p.innerHTML = escapeHtml(message || 'مقدرناش نجيب البيانات دي.') +
    ' <button type="button" class="block-error-retry">حاول تاني</button>';
  const b = p.querySelector('.block-error-retry');
  if (b && typeof retry === 'function') b.addEventListener('click', () => { p.remove(); retry(); });
}

/* سطر «بنحمّل…» لكل شاشة بتجيب بياناتها من السيرفر: من غير ده الشاشة كانت بتفضل فاضية
   أو بالأرقام القديمة طول ما الطلب شغال، ومفيش حاجة تقول إنها لسه بتشتغل */
function trackLoading(fn, panelId) {
  return async function () {
    const panel = document.getElementById(panelId);
    if (!panel) return fn.apply(this, arguments);
    let host = panel.querySelector(':scope > .dash-loading');
    if (!host) {
      host = document.createElement('div');
      host.className = 'dash-loading';
      host.setAttribute('role', 'status');
      host.innerHTML = '<span class="dash-loading-spin" aria-hidden="true"></span><span>بنحمّل بياناتك…</span>';
      const g = panel.querySelector('.app-greet, .dash-greet, .lb-greet');
      let top = g;
      while (top && top.parentNode !== panel) top = top.parentNode;
      if (top && top.nextSibling) panel.insertBefore(host, top.nextSibling);
      else panel.insertBefore(host, panel.firstChild);
    }
    host._n = (host._n || 0) + 1;
    host.hidden = false;
    panel.setAttribute('aria-busy', 'true');
    try { return await fn.apply(this, arguments); }
    finally {
      host._n -= 1;
      if (host._n <= 0) { host.hidden = true; panel.removeAttribute('aria-busy'); }
    }
  };
}
renderDashboard = trackLoading(renderDashboard, 'tab-dashboard');
renderLeaderboard = trackLoading(renderLeaderboard, 'tab-leaderboard');
renderSchoolDashboard = trackLoading(renderSchoolDashboard, 'tab-school');
renderTeacherDashboard = trackLoading(renderTeacherDashboard, 'tab-teacher');
renderParentDashboard = trackLoading(renderParentDashboard, 'tab-parent');
renderMinistryDashboard = trackLoading(renderMinistryDashboard, 'tab-ministry');

generatePlanBtn.addEventListener('click', generateStudyPlan);
regeneratePlanBtn.addEventListener('click', () => {
  plannerResultCard.classList.add('hidden');
  plannerFormCard.scrollIntoView({ behavior: 'smooth', block: 'start' });
});

// ── 6e. STUDENT DASHBOARD ────────────────────────────────────────
dashboardLoginBtn.addEventListener('click', () => openAuthModal('login'));
dashGoToPlannerBtn.addEventListener('click', () => document.querySelector('[data-tab="planner"]').click());

function formatRelativeArabic(sqliteUtcStr) {
  if (!sqliteUtcStr) return '';
  const d = new Date(sqliteUtcStr.replace(' ', 'T') + 'Z');
  const diffMin = Math.floor((Date.now() - d.getTime()) / 60000);
  if (diffMin < 1) return 'الآن';
  if (diffMin < 60) return `قبل ${diffMin} دقيقة`;
  const hours = Math.floor(diffMin / 60);
  if (hours < 24) return `قبل ${arCount(hours, ['ساعة', 'ساعتين', 'ساعات', 'ساعة'])}`;
  const days = Math.floor(hours / 24);
  if (days === 1) return 'امبارح';
  if (days < 7) return `قبل ${arCount(days, ['يوم', 'يومين', 'أيام', 'يوم'])}`;
  return d.toLocaleDateString('ar-EG');
}

const ACT_ICON = (id) => `<svg class="ico" aria-hidden="true" focusable="false"><use href="#ic-${id}"/></svg>`;
const ACTIVITY_ICONS = { explain:ACT_ICON('chat'), summarize:ACT_ICON('pen'), questions:ACT_ICON('help'), homework:ACT_ICON('camera'), study_plan:ACT_ICON('planner'), voice:ACT_ICON('mic'), quiz:ACT_ICON('award') };
const ACTIVITY_LABELS = { explain:'شرح', summarize:'تلخيص', questions:'أسئلة اختبار', homework:'حلّ واجب', study_plan:'توليد جدول', voice:'محادثة صوتية', quiz:'اختبار تفاعلي' };

async function renderDashboard() {
  if (!currentUser) {
    dashboardLoginCta.classList.remove('hidden');
    dashboardContent.classList.add('hidden');
    return;
  }
  dashboardLoginCta.classList.add('hidden');
  dashboardContent.classList.remove('hidden');
  dashboardContent.querySelectorAll('.block-error[data-inline]').forEach(n => n.remove());
  dashboardWelcome.textContent = `أهلاً بيك يا ${currentUser.full_name} `;

  // طلبات ربط من أولياء الأمور (بس لو الحساب طالب)
  if (currentUser.role === 'student') {
    try {
      const res = await fetch('/api/student/pending-requests');
      if (!res.ok) throw new Error(`خطأ من الخادم (${res.status})`);
      const data = await res.json();
      const requests = data.requests || [];
      dashParentRequestsCard.classList.toggle('hidden', requests.length === 0);
      dashParentRequestsList.innerHTML = requests.map(r => `
        <div class="school-person-row">
          <div class="school-person-avatar">${initialsOf(r.parent_name)}</div>
          <div class="school-person-body">
            <div class="school-person-name">${escapeHtml(r.parent_name)}</div>
            <div class="school-person-sub">${escapeHtml(r.parent_email)}</div>
          </div>
          <div class="request-actions">
            <button class="request-approve-btn" data-link-id="${r.link_id}" data-approve="1" title="موافقة" aria-label="موافقة"><svg class="ico" viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12.5l5.2 5.2L20 6.8"/></svg></button>
            <button class="request-reject-btn" data-link-id="${r.link_id}" data-approve="0" title="رفض" aria-label="رفض"><svg class="ico" aria-hidden="true" focusable="false"><use href="#ic-close"/></svg></button>
          </div>
        </div>`).join('');
    } catch (err) {
      dashParentRequestsCard.classList.remove('hidden');
      showBlockError(dashParentRequestsList, err.message, renderDashboard);
    }
  } else {
    dashParentRequestsCard.classList.add('hidden');
  }

  // Streak + Points
  try {
    const res = await fetch('/api/streak');
    if (!res.ok) throw new Error(`خطأ من الخادم (${res.status})`);
    const data = await res.json();
    const num = (v) => (v === null || v === undefined || v === '' || Number.isNaN(Number(v))) ? '—' : v;
    dashStreakNum.textContent = num(data.currentStreak);
    dashBestNum.textContent = num(data.longestStreak);
    dashPointsNum.textContent = num(data.points);
  } catch (err) {
    /* بدل ما السلسلة تبان صفر كأنها الحقيقة، والكارت بيفضل مكانه */
    dashStreakNum.textContent = '—';
    dashBestNum.textContent = '—';
    dashPointsNum.textContent = '—';
    appendBlockError(dashStreakNum, err.message, renderDashboard);
  }

  // Study Plan preview
  try {
    const res = await fetch('/api/study-plan');
    if (!res.ok) throw new Error(`خطأ من الخادم (${res.status})`);
    const data = await res.json();
    if (data.plan) {
      const daysWithWork = (data.plan.days || []).filter(d => d.blocks && d.blocks.length).length;
      dashPlanPreview.innerHTML = `
        <p style="margin-bottom:8px">${escapeHtml(data.plan.summary || '')}</p>
        <p style="color:var(--txt-3);font-size:.76rem"> ${daysWithWork} يوم مذاكرة في جدولك الحالي</p>`;
    } else {
      dashPlanPreview.innerHTML = `<p class="dash-plan-empty">لسه معملتش جدول دراسي — روح تبويب " جدولي" وولّد واحد</p>`;
    }
  } catch (err) {
    showBlockError(dashPlanPreview, err.message, renderDashboard);
  }

  // Activity log
  try {
    const res = await fetch('/api/activity');
    if (!res.ok) throw new Error(`خطأ من الخادم (${res.status})`);
    const data = await res.json();
    const activity = data.activity || [];
    dashActivityNum.textContent = activity.length;
    dashActivityList.innerHTML = activity.length
      ? activity.map(a => `
          <div class="dash-activity-item">
            <div class="dash-activity-icon">${ACTIVITY_ICONS[a.mode] || ''}</div>
            <div class="dash-activity-body">
              <div class="dash-activity-snippet">${ACTIVITY_LABELS[a.mode] || a.mode}${a.snippet ? ' · ' + escapeHtml(a.snippet) : ''}</div>
              <div class="dash-activity-time">${formatRelativeArabic(a.created_at)}</div>
            </div>
          </div>`).join('')
      : `<p class="dash-activity-empty">لسه مفيش أي نشاط مسجّل — اسأل أول سؤال ليك!</p>`;
  } catch (err) {
    dashActivityNum.textContent = '—';
    showBlockError(dashActivityList, err.message, renderDashboard);
  }

  // Badges
  try {
    const res = await fetch('/api/badges');
    if (!res.ok) throw new Error(`خطأ من الخادم (${res.status})`);
    const data = await res.json();
    // الرد ممكن يرجع من غير العدادات (مثلًا 401 أو شكل قديم)، فمنكتبش undefined
    const badgeList = Array.isArray(data.badges) ? data.badges : [];
    const earnedN = Number.isFinite(data.earnedCount) ? data.earnedCount : badgeList.filter(b => b.earned).length;
    const totalN = Number.isFinite(data.totalCount) ? data.totalCount : badgeList.length;
    dashBadgesCount.textContent = totalN ? `${earnedN}/${totalN}` : '';
    dashBadgesGrid.innerHTML = badgeList.length ? badgeList.map(b => `
      <div class="badge-card ${b.earned ? 'earned' : 'locked'}" title="${escapeHtml(b.desc)}">
        <span class="badge-icon">${b.icon}</span>
        <span class="badge-title">${escapeHtml(b.title)}</span>
        ${b.earned ? '' : (() => {
          const thr = Number(b.threshold) || 0;
          const cur = Math.min(Number(b.current) || 0, thr);
          const pct = thr ? Math.round((cur / thr) * 100) : 0;
          return `<span class="badge-progress" style="--p:${pct}%">${cur}/${thr}</span>`;
        })()}
      </div>`).join('') : `<p class="dash-activity-empty">لسه مفيش أوسمة متاحة دلوقتي</p>`;

    // احتفال بأوسمة جديدة اتفتحت من أول ما فتحنا الصفحة في الجلسة دي
    const newlyEarnedKeys = badgeList.filter(b => b.earned).map(b => b.key);
    if (previouslyEarnedBadgeKeys !== null) {
      const newOnes = newlyEarnedKeys.filter(k => !previouslyEarnedBadgeKeys.includes(k));
      if (newOnes.length) {
        const badge = badgeList.find(b => b.key === newOnes[0]);
        showToast(` وسام جديد: ${badge.icon} ${badge.title}!`, 'success');
      }
    }
    previouslyEarnedBadgeKeys = newlyEarnedKeys;
  } catch (err) {
    showBlockError(dashBadgesGrid, err.message, renderDashboard);
  }
}
let previouslyEarnedBadgeKeys = null;

dashParentRequestsList.addEventListener('click', async (e) => {
  const btn = e.target.closest('[data-link-id]');
  if (!btn) return;
  const linkId = Number(btn.dataset.linkId);
  const approve = btn.dataset.approve === '1';
  const row = btn.closest('.school-person-row');
  const prevOpacity = row ? row.style.opacity : '';
  if (row) row.style.opacity = '.5';
  try {
    const res = await fetch('/api/student/respond-request', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ link_id: linkId, approve })
    });
    /* من غير السطر ده كان أي فشل (401/500) بيطلع رسالة نجاح كدبة والطلب لسه واقف */
    if (!res.ok) throw new Error('respond failed');
    showToast(approve ? ' تم قبول طلب المتابعة' : ' تم رفض الطلب', approve ? 'success' : '');
    renderDashboard();
  } catch {
    if (row) row.style.opacity = prevOpacity;
    showToast('الطلب ما اتغيّرش، جرّب تاني', 'error');
  }
});

// ── 6e2. SCHOOL DASHBOARD ─────────────────────────────────────
schoolLoginBtn.addEventListener('click', () => openAuthModal('login'));

function initialsOf(name) {
  return (name || '').trim().split(/\s+/).slice(0, 2).map(w => w[0]).join('').toUpperCase();
}

function renderSchoolPersonRow(person, isStudent) {
  const streakBadge = isStudent
    ? (person.current_streak > 0
        ? `<span class="school-person-streak"> ${arCount(person.current_streak, ['يوم', 'يومان', 'أيام', 'يوم'])}</span>`
        : `<span class="school-person-streak inactive">لسه مفيش نشاط</span>`)
    : '';
  /* الصف جايه جاهز من السيرفر بالبادئة بتاعته، فكانت بتطلع "الصف الصف الثالث الإعدادي" */
  const sub = isStudent
    ? `${escapeHtml(gradeLabel(person.grade) || '—')} · ${escapeHtml(person.email)}`
    : escapeHtml(person.email);
  return `
    <div class="school-person-row">
      <div class="school-person-avatar">${initialsOf(person.full_name)}</div>
      <div class="school-person-body">
        <div class="school-person-name">${escapeHtml(person.full_name)}</div>
        <div class="school-person-sub">${sub}</div>
      </div>
      ${streakBadge}
    </div>`;
}

async function renderSchoolDashboard() {
  schoolLoginCta.classList.add('hidden');
  schoolWrongRoleCta.classList.add('hidden');
  schoolContent.classList.add('hidden');

  if (!currentUser) { schoolLoginCta.classList.remove('hidden'); return; }
  if (currentUser.role !== 'school_admin') { schoolWrongRoleCta.classList.remove('hidden'); return; }

  const errHost = ensureDashErrorHost('schoolErrorHost', schoolContent);
  clearDashError(errHost);

  try {
    const res = await fetch('/api/school/dashboard');
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'حصل خطأ');

    schoolContent.classList.remove('hidden');
    schoolWelcome.textContent = ` ${data.school.name}`;
    setStatNum(schoolTeachersNum, arStatBig(data.stats.totalTeachers, ['معلم', 'معلمان', 'معلمين', 'معلمًا'], 'لا معلمين'));
    setStatNum(schoolStudentsNum, arStatBig(data.stats.totalStudents, ['طالب', 'طالبان', 'طلاب', 'طالبًا'], 'لا طلاب'));
    setStatNum(schoolActiveNum, arStatBig(data.stats.activeToday, ['نشط', 'نشطان', 'نشطين', 'نشط'], 'لا حد'));
    setStatNum(schoolAvgStreakNum, arCount(data.stats.avgStreak, ['يوم', 'يومان', 'أيام', 'يوم']));
    if (schoolTeachersLabel) schoolTeachersLabel.textContent = 'المعلمون';
    if (schoolStudentsLabel) schoolStudentsLabel.textContent = 'الطلاب';
    if (schoolActiveLabel) schoolActiveLabel.textContent = 'النهاردة';
    if (schoolAvgStreakLabel) schoolAvgStreakLabel.textContent = 'متوسط السلسلة';

    schoolTeachersList.innerHTML = data.teachers.length
      ? data.teachers.map(t => renderSchoolPersonRow(t, false)).join('')
      : `<p class="school-list-empty">لسه مفيش معلمين مسجّلين بالمدرسة دي</p>`;

    schoolStudentsList.innerHTML = data.students.length
      ? data.students.map(s => renderSchoolPersonRow(s, true)).join('')
      : `<p class="school-list-empty">لسه مفيش طلاب مسجّلين بالمدرسة دي</p>`;
  } catch (err) {
    /* مش بنكمل بلوحة أصفار: المحتوى بيتخفي والرسالة بتظهر مكانه */
    schoolContent.classList.add('hidden');
    showDashError(errHost, err.message, renderSchoolDashboard);
  }
}

// ── 6e3. TEACHER DASHBOARD ────────────────────────────────────
teacherLoginBtn.addEventListener('click', () => openAuthModal('login'));
let teacherStudentsCache = [];

function gradeLabel(grade) {
  if (!grade) return 'بدون صف';
  const g = String(grade).trim();
  if (g.startsWith('الصف')) return g;              // الاسم الكامل جاهز
  return `الصف ${getGradeLabel(g)}`;               // كود رقمي 1..12
}

teacherGradeFilter.addEventListener('change', () => renderTeacherStudentsList());

function renderTeacherStudentsList() {
  const filterGrade = teacherGradeFilter.value;
  const filtered = filterGrade ? teacherStudentsCache.filter(s => s.grade === filterGrade) : teacherStudentsCache;

  const attention = filtered.filter(s => s.needsAttention);
  teacherAttentionList.innerHTML = attention.length
    ? attention.map(s => renderTeacherStudentRow(s)).join('')
    : `<p class="school-list-empty">كل الطلاب نشيطين، مفيش حد محتاج متابعة دلوقتي </p>`;

  teacherStudentsList.innerHTML = filtered.length
    ? filtered.map(s => renderTeacherStudentRow(s)).join('')
    : `<p class="school-list-empty">لسه مفيش طلاب في المدرسة دي بالصف ده</p>`;
}

function renderTeacherStudentRow(s) {
  const lastActive = s.last_activity_at ? formatRelativeArabic(s.last_activity_at) : 'لسه مفيش نشاط';
  const badge = s.needsAttention
    ? `<span class="school-person-streak inactive">⏸ ${lastActive}</span>`
    : `<span class="school-person-streak"> ${s.current_streak} يوم</span>`;
  return `
    <div class="school-person-row">
      <div class="school-person-avatar">${initialsOf(s.full_name)}</div>
      <div class="school-person-body">
        <div class="school-person-name">${escapeHtml(s.full_name)}</div>
        <div class="school-person-sub"><span>${gradeLabel(s.grade)}</span><span>${arCount(s.total_activity, ['نشاط', 'نشاطين', 'أنشطة', 'نشاط'])}</span><span>${arCount(s.homework_count, ['واجب', 'واجبين', 'واجبات', 'واجب'])}</span><span>${arCount(s.quiz_count, ['اختبار', 'اختبارين', 'اختبارات', 'اختبار'])}</span></div>
      </div>
      ${badge}
    </div>`;
}

async function renderTeacherDashboard() {
  teacherLoginCta.classList.add('hidden');
  teacherWrongRoleCta.classList.add('hidden');
  teacherNoSchoolCta.classList.add('hidden');
  teacherContent.classList.add('hidden');

  if (!currentUser) { teacherLoginCta.classList.remove('hidden'); return; }
  if (currentUser.role !== 'teacher') { teacherWrongRoleCta.classList.remove('hidden'); return; }

  const errHost = ensureDashErrorHost('teacherErrorHost', teacherContent);
  clearDashError(errHost);

  try {
    const res = await fetch('/api/teacher/dashboard');
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'حصل خطأ');

    if (!data.school) { teacherNoSchoolCta.classList.remove('hidden'); return; }

    teacherContent.classList.remove('hidden');
    teacherWelcome.textContent = ` ${data.school.name}`;
    teacherStudentsNum.textContent = data.stats.totalStudents;
    teacherActiveWeekNum.textContent = data.stats.activeThisWeek;
    teacherAvgPointsNum.textContent = data.stats.avgPoints;
    teacherHomeworkNum.textContent = data.stats.totalHomeworkSolved;

    teacherStudentsCache = data.students;

    // املأ فلتر الصفوف بالصفوف الموجودة فعليًا بين الطلاب بس
    const grades = [...new Set(data.students.map(s => s.grade).filter(Boolean))].sort((a,b)=>Number(a)-Number(b));
    teacherGradeFilter.innerHTML = '<option value="">كل الصفوف</option>' +
      grades.map(g => `<option value="${g}">${gradeLabel(g)}</option>`).join('');

    renderTeacherStudentsList();
  } catch (err) {
    teacherContent.classList.add('hidden');
    showDashError(errHost, err.message, renderTeacherDashboard);
  }
}

// ── 6e4. PARENT DASHBOARD ─────────────────────────────────────
parentLoginBtn.addEventListener('click', () => openAuthModal('login'));

parentAddChildBtn.addEventListener('click', async () => {
  const email = parentChildEmail.value.trim();
  parentAddError.classList.add('hidden');
  if (!email) { parentAddError.textContent = 'اكتب بريد إلكتروني'; parentAddError.classList.remove('hidden'); return; }

  parentAddChildBtn.disabled = true;
  try {
    const res = await fetch('/api/parent/link-request', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ student_email: email })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'حصل خطأ');

    if (data.status === 'approved') showToast(`إنت متابع لـ ${data.studentName} بالفعل `, 'success');
    else showToast(` اتبعت طلب لـ ${data.studentName}، مستني موافقته`, 'success');
    parentChildEmail.value = '';
    renderParentDashboard();
  } catch (err) {
    parentAddError.textContent = err.message;
    parentAddError.classList.remove('hidden');
  } finally { parentAddChildBtn.disabled = false; }
});

function renderParentChildCard(child) {
  const planHtml = child.planSummary
    ? `<div class="parent-child-plan"> ${escapeHtml(child.planSummary)}</div>`
    : `<div class="parent-child-plan">لسه معملش جدول دراسي</div>`;

  const activityHtml = child.recentActivity.length
    ? child.recentActivity.map(a => `
        <div class="parent-child-activity-item">${ACTIVITY_ICONS[a.mode] || ''} ${ACTIVITY_LABELS[a.mode] || a.mode}${a.snippet ? ' · ' + escapeHtml(a.snippet) : ''} · ${formatRelativeArabic(a.created_at)}</div>`).join('')
    : `<p class="dash-activity-empty">لسه مفيش نشاط مسجّل</p>`;

  return `
    <div class="parent-child-card">
      <div class="parent-child-header">
        <div class="school-person-avatar">${initialsOf(child.full_name)}</div>
        <div>
          <div class="parent-child-name">${escapeHtml(child.full_name)}</div>
          <div class="parent-child-grade">${gradeLabel(child.grade)}</div>
        </div>
      </div>
      <div class="parent-child-stats">
        <span class="parent-child-stat-chip"> ${arCount(child.currentStreak, ['يوم متتالي', 'يومان متتاليان', 'أيام متتالية', 'يومًا متتاليًا'])}</span>
        <span class="parent-child-stat-chip"> أفضل ${arCount(child.longestStreak, ['يوم', 'يومين', 'أيام', 'يوم'])}</span>
        <span class="parent-child-stat-chip"> ${arCount(child.points, ['نقطة', 'نقطتان', 'نقاط', 'نقطة'])}</span>
      </div>
      ${planHtml}
      <div class="parent-child-activity-title">آخر الأنشطة</div>
      ${activityHtml}
    </div>`;
}

async function renderParentDashboard() {
  parentLoginCta.classList.add('hidden');
  parentWrongRoleCta.classList.add('hidden');
  parentContent.classList.add('hidden');

  if (!currentUser) { parentLoginCta.classList.remove('hidden'); return; }
  if (currentUser.role !== 'parent') { parentWrongRoleCta.classList.remove('hidden'); return; }
  parentContent.classList.remove('hidden');

  try {
    const linksRes = await fetch('/api/parent/links');
    if (!linksRes.ok) throw new Error(`خطأ من الخادم (${linksRes.status})`);
    const linksData = await linksRes.json();
    const pending = (linksData.links || []).filter(l => l.status === 'pending');

    parentPendingCard.classList.toggle('hidden', pending.length === 0);
    parentPendingList.innerHTML = pending.map(l => `
      <div class="school-person-row">
        <div class="school-person-avatar">${initialsOf(l.full_name)}</div>
        <div class="school-person-body">
          <div class="school-person-name">${escapeHtml(l.full_name)}</div>
          <div class="school-person-sub">${gradeLabel(l.grade)} · مستني موافقته</div>
        </div>
      </div>`).join('');
  } catch (err) {
    /* الطلب فشل مش معناها مفيش طلبات مستنية: بنفتح الكارت ونقول الحقيقة بدل قايمة فاضية */
    parentPendingCard.classList.remove('hidden');
    showBlockError(parentPendingList, 'مقدرناش نجيب طلبات الربط دلوقتي.', renderParentDashboard);
  }

  try {
    const res = await fetch('/api/parent/dashboard');
    if (!res.ok) throw new Error(`خطأ من الخادم (${res.status})`);
    const data = await res.json();
    parentChildrenWrap.innerHTML = (data.children && data.children.length)
      ? data.children.map(c => renderParentChildCard(c)).join('')
      : `<p class="school-list-empty">لسه مفيش أطفال متابَعين — اربط حساب ابنك/بنتك من فوق</p>`;
  } catch (err) {
    /* نفس الحكاية: "مفيش أطفال" جملة تقرير، ومينفعش تطلع لأن الطلب وقع */
    showBlockError(parentChildrenWrap, 'مقدرناش نجيب بيانات الأطفال دلوقتي.', renderParentDashboard);
  }
}

// ── 6e5. MINISTRY DASHBOARD ───────────────────────────────────
ministryLoginBtn.addEventListener('click', () => openAuthModal('login'));

async function renderMinistryDashboard() {
  ministryLoginCta.classList.add('hidden');
  ministryWrongRoleCta.classList.add('hidden');
  ministryContent.classList.add('hidden');

  if (!currentUser) { ministryLoginCta.classList.remove('hidden'); return; }
  if (currentUser.role !== 'ministry') { ministryWrongRoleCta.classList.remove('hidden'); return; }

  const errHost = ensureDashErrorHost('ministryErrorHost', ministryContent);
  clearDashError(errHost);

  try {
    const res = await fetch('/api/ministry/dashboard');
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'حصل خطأ');

    ministryContent.classList.remove('hidden');
    const statNum = (v) => (v === null || v === undefined || v === '') ? '—' : v;
    ministrySchoolsNum.textContent = statNum(data.stats.totalSchools);
    ministryStudentsNum.textContent = statNum(data.stats.totalStudents);
    ministryTeachersNum.textContent = statNum(data.stats.totalTeachers);
    ministryActiveNum.textContent = statNum(data.stats.activeToday);

    const maxCount = Math.max(1, ...data.gradeDistribution.map(g => g.count));
    ministryGradeChart.innerHTML = data.gradeDistribution.length
      ? data.gradeDistribution.map(g => `
          <div class="ministry-grade-row">
            <span class="ministry-grade-label">${gradeLabel(g.grade)}</span>
            <div class="ministry-grade-bar-wrap"><div class="ministry-grade-bar" style="width:${(g.count/maxCount*100).toFixed(0)}%"></div></div>
            <span class="ministry-grade-count">${g.count}</span>
          </div>`).join('')
      : `<p class="school-list-empty">لسه مفيش طلاب مسجّلين بصفوف محددة</p>`;

    ministrySchoolsTable.innerHTML = data.schools.length
      ? data.schools.map(s => `
          <div class="ministry-school-row">
            <span class="ministry-school-name">${escapeHtml(s.name)}</span>
            <div class="ministry-school-stats">
              <span class="ministry-school-chip"><b>${s.student_count}</b> ${arPlural(s.student_count, ['طالب', 'طالبان', 'طلاب', 'طالبًا'])}</span>
              <span class="ministry-school-chip"><b>${s.teacher_count}</b> ${arPlural(s.teacher_count, ['معلم', 'معلمان', 'معلمون', 'معلمًا'])}</span>
              <span class="ministry-school-chip">${arCount(s.active_today, ['نشط', 'نشطان', 'نشطين', 'نشط'])} النهاردة</span>
              <span class="ministry-school-chip">متوسط ${arCount(s.avg_streak, ['يوم', 'يومان', 'أيام', 'يوم'])}</span>
            </div>
          </div>`).join('')
      : `<p class="school-list-empty">لسه مفيش مدارس مسجّلة على المنصة</p>`;
  } catch (err) {
    ministryContent.classList.add('hidden');
    showDashError(errHost, err.message, renderMinistryDashboard);
  }
}

// ── 6e6. LEADERBOARD ──────────────────────────────────────────
leaderboardLoginBtn.addEventListener('click', () => openAuthModal('login'));
let currentLbScope = 'global';

lbScopeGlobal.addEventListener('click', () => { setLbScope('global'); });
lbScopeSchool.addEventListener('click', () => { setLbScope('school'); });

function setLbScope(scope) {
  currentLbScope = scope;
  lbScopeGlobal.classList.toggle('active', scope === 'global');
  lbScopeSchool.classList.toggle('active', scope === 'school');
  renderLeaderboard();
}

async function renderLeaderboard() {
  leaderboardLoginCta.classList.add('hidden');
  leaderboardContent.classList.add('hidden');
  if (!currentUser) { leaderboardLoginCta.classList.remove('hidden'); return; }
  leaderboardContent.classList.remove('hidden');

  try {
    const res = await fetch(`/api/leaderboard?scope=${currentLbScope}`);
    if (!res.ok) throw new Error('leaderboard failed');
    const data = await res.json();

    if (data.noSchool) {
      myRankCard.classList.add('hidden');
      leaderboardList.innerHTML = `<p class="school-list-empty">حسابك مش مرتبط بمدرسة، فمينفعش نعرض ترتيب مدرستك. جرّب " عام" بدل كده</p>`;
      return;
    }

    if (data.myRank) {
      myRankCard.classList.remove('hidden');
      myRankNum.textContent = `#${data.myRank}`;
      myRankPoints.textContent = arCount(data.myPoints, ['نقطة', 'نقطتان', 'نقاط', 'نقطة']);
    } else {
      myRankCard.classList.add('hidden');
    }

    leaderboardList.innerHTML = data.top.length
      ? data.top.map((s, i) => {
          const rank = i + 1;
          const topClass = rank <= 3 ? `top${rank}` : '';
          const isMe = currentUser.role === 'student' && s.id === currentUser.id;
          return `
            <div class="leaderboard-row ${topClass} ${isMe ? 'is-me' : ''}">
              <span class="leaderboard-rank" aria-hidden="true">${rank}</span>
              <div class="school-person-avatar">${initialsOf(s.full_name)}</div>
              <div class="leaderboard-body">
                <div class="leaderboard-name"><span class="lb-name-text">${escapeHtml(s.full_name)}</span>${isMe ? '<span class="lb-you">إنت</span>' : ''}</div>
                <div class="leaderboard-sub">${gradeLabel(s.grade)} · ${arCount(s.current_streak, ['يوم', 'يومان', 'أيام', 'يوم'])}</div>
              </div>
              <div class="leaderboard-points"><b>${s.points}</b><span>${arPlural(s.points, ['نقطة', 'نقطتان', 'نقاط', 'نقطة'])}</span></div>
            </div>`;
        }).join('')
      : `<p class="school-list-empty">لسه مفيش طلاب لهم نقاط في القائمة دي</p>`;
  } catch {
    leaderboardList.innerHTML = `<p class="school-list-empty">حصل خطأ، حاول تاني</p>`;
  }
}

// ── 6f. VOICE CHAT (المحادثة الصوتية) ────────────────────────────
let voiceLang = 'ar';           // 'ar' | 'en'
let voiceHistory = [];          // [{role:'user'|'assistant', content:string}, ...]
let voiceRecognition = null;
let voiceSeededFor = null;      // الخيط اللي اللوحة اتملت منه
let voiceState = 'idle';        // idle | listening | thinking | speaking

function voiceSupported() {
  return !!(window.SpeechRecognition || window.webkitSpeechRecognition);
}

function initVoiceChat() {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) {
    voiceEntryBtn.style.opacity = '0.4';
    voiceEntryBtn.style.cursor = 'not-allowed';
    voiceEntryBtn.title = 'المتصفح ده مش بيدعم التعرف على الصوت';
    return;
  }
  voiceRecognition = new SR();
  voiceRecognition.continuous = false;
  voiceRecognition.interimResults = false;

  voiceRecognition.onresult = (e) => {
    const transcript = e.results[0][0].transcript;
    addVoiceBubble('user', transcript);
    voiceHistory.push({ role: 'user', content: transcript });
    sendVoiceMessage(transcript);
  };
  voiceRecognition.onerror = (e) => {
    const code = (e && e.error) || '';
    setVoiceState('idle');
    if (code === 'not-allowed' || code === 'service-not-allowed') {
      showToast(' لازم تسمح للموقع باستخدام المايكروفون من إعدادات المتصفح', 'error');
    } else if (code === 'no-speech') {
      showToast('مسمعتش حاجة — اضغط المايك وجرب تاني', '');
    } else if (code === 'network') {
      showToast(' مشكلة في الشبكة أثناء التعرف على الصوت', 'error');
    } else if (code === 'audio-capture') {
      showToast(' مفيش مايكروفون متاح على الجهاز', 'error');
    } else {
      showToast(' لم يتم التعرف على الصوت، حاول تاني', 'error');
    }
  };
  voiceRecognition.onend = () => {
    if (voiceState === 'listening') setVoiceState('idle');
  };
}
initVoiceChat();

function setVoiceState(state) {
  voiceState = state;
  voiceMicBtn.classList.remove('listening', 'thinking', 'speaking');
  voiceMicBtn.disabled = false;
  if (state === 'listening') { voiceMicBtn.classList.add('listening'); voiceStatus.textContent = ' بسمعك… اتكلم دلوقتي'; voiceMicBtn.setAttribute('aria-label','جاري الاستماع، اضغط للإيقاف'); }
  else if (state === 'thinking') { voiceMicBtn.classList.add('thinking'); voiceMicBtn.disabled = true; voiceStatus.textContent = ' بيفكر…'; voiceMicBtn.setAttribute('aria-label','المعلم الذكي بيفكر في الرد'); }
  else if (state === 'speaking') { voiceMicBtn.classList.add('speaking'); voiceStatus.textContent = ' بيتكلم… اضغط للمقاطعة'; voiceMicBtn.setAttribute('aria-label','جاري الرد صوتيًا، اضغط للمقاطعة'); }
  else { voiceStatus.textContent = 'اضغط للتكلم'; voiceMicBtn.setAttribute('aria-label','اضغط للتحدث'); }
}

function addVoiceBubble(role, text) {
  voiceEmptyHint.style.display = 'none';
  const bubble = document.createElement('div');
  bubble.className = `voice-bubble ${role}`;
  bubble.textContent = text;
  voiceMessages.appendChild(bubble);
  voiceMessages.scrollTop = voiceMessages.scrollHeight;
  return bubble;
}

async function sendVoiceMessage(transcript) {
  setVoiceState('thinking');
  const thinkingBubble = addVoiceBubble('assistant', '...');
  thinkingBubble.classList.add('thinking');

  try {
    const res = await fetch('/ask-ai', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        question: transcript, mode: 'voice', lang: voiceLang,
        history: voiceHistory.slice(-6), thread_id: window.__threadId || null
      })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'حصل خطأ، حاول تاني');

    thinkingBubble.remove();
    addVoiceBubble('assistant', data.answer);
    voiceHistory.push({ role: 'assistant', content: data.answer });
    /* الدور اتحفظ في الخيط على السيرفر: نفس الدور يظهر في سطح السؤال من غير إعادة تحميل */
    if (data.thread_id && window.__threadAddTurns) {
      voiceSeededFor = data.thread_id;
      window.__threadAddTurns([
        { role: 'user', text: transcript, mode: 'voice', status: 'ok' },
        { turn_id: data.turn_id, role: 'assistant', text: data.answer, mode: 'voice', status: 'ok' }
      ]);
    }
    recordStreakActivity();
    speakVoiceAnswer(data.answer);
  } catch (err) {
    thinkingBubble.remove();
    addVoiceBubble('assistant', ` ${err.message || 'حصل خطأ، حاول تاني'}`);
    setVoiceState('idle');
  }
}

function primeSpeech() {
  // iOS Safari بيمنع أي كلام من غير لمسة مباشرة، فبنفتح المحرك بجملة فاضية
  try {
    if (!('speechSynthesis' in window)) return;
    const u = new SpeechSynthesisUtterance(' ');
    u.volume = 0;
    window.speechSynthesis.speak(u);
    window.speechSynthesis.cancel();
  } catch (e) {}
}

async function speakVoiceAnswer(text) {
  if (!('speechSynthesis' in window)) { setVoiceState('idle'); return; }
  window.speechSynthesis.cancel();
  await ensureVoicesLoaded();
  const voice = pickVoice(voiceLang === 'en' ? 'en' : 'ar');
  const utter = new SpeechSynthesisUtterance(text);
  utter.lang = voice ? voice.lang : (voiceLang === 'en' ? 'en-US' : 'ar-EG');
  if (voice) utter.voice = voice;
  utter.rate = ttsRate;
  utter.onstart = () => setVoiceState('speaking');
  utter.onend = () => setVoiceState('idle');
  utter.onerror = () => setVoiceState('idle');
  window.speechSynthesis.speak(utter);

  // شبكة أمان: لو المتصفح رفض يبدأ الكلام لوحده، بنعرض زرار تشغيل
  setTimeout(() => {
    if (voiceState !== 'speaking' && window.speechSynthesis && !window.speechSynthesis.speaking) {
      const bubble = voiceMessages.lastElementChild;
      if (bubble && !bubble.querySelector('.voice-play-fallback')) {
        const b = document.createElement('button');
        b.className = 'voice-play-fallback';
        b.type = 'button';
        b.textContent = 'شغّل الرد صوتيًا';
        b.addEventListener('click', () => {
          primeSpeech();
          const again = new SpeechSynthesisUtterance(text);
          if (voice) again.voice = voice;
          again.lang = utter.lang;
          again.rate = ttsRate;
          again.onstart = () => setVoiceState('speaking');
          again.onend = () => setVoiceState('idle');
          window.speechSynthesis.speak(again);
        });
        bubble.appendChild(b);
      }
    }
  }, 900);
}

function openVoiceChat() {
  if (!voiceSupported()) { showToast(' المتصفح ده مش بيدعم المحادثة الصوتية', 'error'); return; }
  voiceOverlay.classList.remove('hidden');
  seedVoiceFromThread();
}
/* اللوحة بتتملا من أدوار الصوت المحفوظة في الخيط الحالي، فبعد إعادة التحميل أو من جهاز تاني
   المحادثة الصوتية لسه موجودة. لو الخيط اتبدّل بتتبني من أول وجديد */
async function seedVoiceFromThread() {
  const id = window.__threadId;
  if (!id || voiceSeededFor === id) return;
  try {
    const res = await fetch('/api/thread/' + encodeURIComponent(id));
    if (!res.ok) throw new Error('thread read failed');
    const data = await res.json();
    if (window.__threadId !== id) return;
    voiceSeededFor = id;
    voiceHistory = [];
    voiceMessages.innerHTML = '';
    voiceMessages.appendChild(voiceEmptyHint);
    voiceEmptyHint.style.display = 'block';
    (data.turns || []).filter(t => t && t.mode === 'voice' && typeof t.text === 'string' && t.text.trim()).forEach(t => {
      addVoiceBubble(t.role === 'user' ? 'user' : 'assistant', t.text);
      voiceHistory.push({ role: t.role === 'user' ? 'user' : 'assistant', content: t.text });
    });
  } catch (e) {
    showToast('مقدرناش نجيب المحادثة الصوتية السابقة، جرّب تفتحها تاني', 'error');
  }
}
/* سطح السؤال بيفتح المحادثة الصوتية من زرار ظاهر في صفه العلوي (مش من الزرار المخفي في الهيرو) */
window.__openVoiceChat = openVoiceChat;
voiceEntryBtn.addEventListener('click', openVoiceChat);
voiceClose.addEventListener('click', () => {
  voiceOverlay.classList.add('hidden');
  if (voiceRecognition && voiceState === 'listening') voiceRecognition.stop();
  window.speechSynthesis && window.speechSynthesis.cancel();
  setVoiceState('idle');
});
voiceResetBtn.addEventListener('click', () => {
  /* محادثة جديدة بجد: خيط جديد، وإلا السيرفر كان هيفضل فاكر الكلام القديم من الخيط */
  voiceSeededFor = null;
  if (window.__threadNewChat) window.__threadNewChat();
  voiceHistory = [];
  voiceMessages.innerHTML = '';
  voiceMessages.appendChild(voiceEmptyHint);
  voiceEmptyHint.style.display = 'block';
  window.speechSynthesis && window.speechSynthesis.cancel();
  setVoiceState('idle');
  showToast(' بدأنا محادثة جديدة', '');
});
voiceLangToggle.addEventListener('click', (e) => {
  const btn = e.target.closest('.voice-lang-btn');
  if (!btn) return;
  voiceLang = btn.dataset.lang;
  voiceLangToggle.querySelectorAll('.voice-lang-btn').forEach(b => b.classList.toggle('active', b === btn));
  if (voiceRecognition) voiceRecognition.lang = voiceLang === 'en' ? 'en-US' : 'ar-EG';
});
voiceMicBtn.addEventListener('click', () => {
  if (voiceState === 'speaking') { window.speechSynthesis.cancel(); setVoiceState('idle'); return; }
  if (voiceState === 'thinking') return;
  if (voiceState === 'listening') { voiceRecognition.stop(); setVoiceState('idle'); return; }
  voiceRecognition.lang = voiceLang === 'en' ? 'en-US' : 'ar-EG';
  primeSpeech();            // على iOS لازم أول نداء للصوت يحصل من لمسة المستخدم
  try { voiceRecognition.start(); setVoiceState('listening'); }
  catch (e) { showToast(' مايكروفون الجهاز مش متاح', 'error'); setVoiceState('idle'); }
});

// ── 6g. COMING SOON — PDF + ASSISTANT MEETING ────────────────────
const SOON_FEATURE_KEY = 'pdf_meeting';

async function renderSoonPage() {
  try {
    const res = await fetch(`/api/feature-interest/count?feature=${SOON_FEATURE_KEY}`);
    if (!res.ok) throw new Error(`خطأ من الخادم (${res.status})`);
    const data = await res.json();
    soonInterestCount.textContent = data.count;
    if (data.registered) {
      soonNotifyBtn.textContent = ' سجّلنا اهتمامك — هنعلن الميزة هنا أول ما تتاح';
      soonNotifyBtn.disabled = true;
    } else {
      soonNotifyBtn.textContent = ' أعلمني لما تتاح';
      soonNotifyBtn.disabled = false;
    }
  } catch (err) {
    /* العدد اللي مش معروف مينفعش يبان صفر: بنحط شرطة وبنقول إننا مقدرناش */
    soonInterestCount.textContent = '—';
    appendBlockError(soonInterestCount, 'مقدرناش نجيب عدد المهتمين دلوقتي.', renderSoonPage);
  }
}

soonNotifyBtn.addEventListener('click', async () => {
  if (!currentUser) {
    showToast(' سجّل دخول الأول عشان تتسجّل في قائمة الاهتمام', '');
    openAuthModal('login');
    return;
  }
  soonNotifyBtn.disabled = true;
  try {
    const res = await fetch('/api/feature-interest', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ feature: SOON_FEATURE_KEY })
    });
    /* كان بيكتب "تم تسجيل اهتمامك" ويقفل الزرار حتى لو السيرفر رفض */
    if (!res.ok) throw new Error('interest failed');
    const data = await res.json();
    soonNotifyBtn.textContent = ' سجّلنا اهتمامك — هنعلن الميزة هنا أول ما تتاح';
    showToast(data.alreadyRegistered ? 'إنت مسجّل بالفعل ' : ' تم تسجيل اهتمامك بنجاح', 'success');
    renderSoonPage();
  } catch {
    soonNotifyBtn.disabled = false;
    showToast('حصل خطأ، حاول تاني', 'error');
  }
});

// ── 7. TTS ─────────────────────────────────────────────────────
// تحميل أصوات القراءة بشكل موثوق — المتصفح (خصوصًا Chrome) بيحمّلها متأخر ومرحلي
// وأول Call لـ getVoices() ممكن يرجع فاضي أو ناقص، فبيقع بالغلط على صوت إنجليزي افتراضي
let _voicesCache = [];
let _voicesReadyPromise = null;
function ensureVoicesLoaded() {
  if (_voicesReadyPromise) return _voicesReadyPromise;
  _voicesReadyPromise = new Promise(resolve => {
    let settled = false;
    const finish = (v) => { if(!settled){ settled=true; _voicesCache=v; resolve(v); } };
    const tryNow = () => {
      const v = window.speechSynthesis.getVoices();
      if (v.length) { _voicesCache = v; return true; }
      return false;
    };
    if (tryNow()) { finish(_voicesCache); return; }
    window.speechSynthesis.onvoiceschanged = () => { if (tryNow()) finish(_voicesCache); };
    // بعض المتصفحات بتحمّل القايمة على دفعات، فبنحاول كذا مرة بدل مرة واحدة بس
    let attempts = 0;
    const poll = setInterval(() => {
      attempts++;
      if (tryNow() || attempts >= 8) { clearInterval(poll); finish(_voicesCache); }
    }, 350);
  });
  return _voicesReadyPromise;
}
// بيدوّر على أي صوت عربي مهما كان الاحتمال (لهجات مختلفة، أو حتى لو الاسم مكتوب "Arabic" من غير كود لغة صحيح)
function pickVoice(langPrefix) {
  const voices = _voicesCache.length ? _voicesCache : window.speechSynthesis.getVoices();
  if (langPrefix === 'ar' && typeof a11yState !== 'undefined' && a11yState.manualVoiceURI) {
    const manual = voices.find(v => v.voiceURI === a11yState.manualVoiceURI);
    if (manual) return manual;
  }
  if (langPrefix !== 'ar') return voices.find(v => v.lang.toLowerCase().startsWith(langPrefix)) || null;
  return voices.find(v => v.lang.toLowerCase() === 'ar-eg')
    || voices.find(v => v.lang.toLowerCase().startsWith('ar'))
    || voices.find(v => /arabic|عرب/i.test(v.name || ''))
    || null;
}
function getAllArabicVoices() {
  const voices = _voicesCache.length ? _voicesCache : window.speechSynthesis.getVoices();
  return voices.filter(v => v.lang.toLowerCase().startsWith('ar') || /arabic|عرب/i.test(v.name || ''));
}
let ttsRate = 0.9; // سرعة القراءة الافتراضية، قابلة للتعديل من لوحة سهولة الوصول

async function speak(text, btn) {
  if(!('speechSynthesis' in window)){showToast('المتصفح لا يدعم القراءة الصوتية','error');return;}
  if(isSpeaking){window.speechSynthesis.cancel();isSpeaking=false;if(btn)btn.classList.remove('active');return;}
  const clean=text.replace(/#+\s/g,'').replace(/\*\*/g,'').replace(/\*/g,'').replace(/[-•]/g,'').trim();
  await ensureVoicesLoaded();
  const arVoice=pickVoice('ar');
  const u=new SpeechSynthesisUtterance(clean); u.lang=arVoice?arVoice.lang:'ar-EG'; u.rate=ttsRate; u.pitch=1;
  if(arVoice) u.voice=arVoice;
  else { showNoArabicVoiceHelp(); }
  u.onstart=()=>{isSpeaking=true;if(btn)btn.classList.add('active');};
  u.onend=()=>{isSpeaking=false;if(btn)btn.classList.remove('active');};
  u.onerror=()=>{isSpeaking=false;if(btn)btn.classList.remove('active');};
  window.speechSynthesis.speak(u);
}

// جهاز المستخدم مفيهوش صوت عربي مثبّت على مستوى نظام التشغيل — ده قيد برّه سيطرة الموقع،
// فبنوريه بالظبط إزاي يظبطها بدل ما نسيبه يسمع صوت إنجليزي بيقرا عربي من غير تفسير
let _a11yVoiceHelpShown = false;
function showNoArabicVoiceHelp() {
  showToast(' جهازك مفيهوش صوت عربي — هيقرا بصوت التاني المتاح', 'error');
  if (_a11yVoiceHelpShown) return;
  _a11yVoiceHelpShown = true;
  const ua = navigator.userAgent;
  const isWin = /Windows/i.test(ua), isMac = /Macintosh/i.test(ua), isAndroid = /Android/i.test(ua);
  let steps = 'من إعدادات نظام التشغيل، ضيف حزمة صوت عربي (Text-to-Speech) ثم أعد تحميل الصفحة.';
  if (isWin) steps = 'الإعدادات ← الوقت واللغة ← اللغة والمنطقة ← أضف لغة "العربية" ← فعّل خاصية التحدث (Speech) الخاصة بيها، وبعدها أعد تحميل الصفحة.';
  else if (isMac) steps = 'إعدادات النظام ← إمكانية الوصول ← المحتوى المنطوق ← اختار صوتًا عربيًا من قائمة النظام، وبعدها أعد تحميل الصفحة.';
  else if (isAndroid) steps = 'إعدادات الجهاز ← إعدادات إضافية ← تحويل النص إلى كلام ← ثبّت بيانات اللغة العربية.';
  showToast(steps, '');
}

ttsBtn.addEventListener('click', ()=>speak(lastResponse,ttsBtn));

// ── 8. COPY ────────────────────────────────────────────────────
copyBtn.addEventListener('click', async ()=>{
  if(!lastResponse) return;
  try{await navigator.clipboard.writeText(lastResponse);showToast(' تم النسخ','success');}
  catch{showToast('تعذّر النسخ','error');}
});

// ── 9. API CALL ────────────────────────────────────────────────
async function askAI(mode, reuse) {
  /* الإعادة بتقرأ من الـ payload مش من الحقل: الحقل بيتفضّى بعد الإجابة */
  const question=((reuse && typeof reuse.question==='string') ? reuse.question : questionInput.value).trim();
  if(mode==='homework' && !selectedImage){
    showToast(' اختار صورة الواجب دلوقتي…','');
    pendingAutoSubmitMode='homework';
    imageInput.click();
    return;
  }
  if(mode==='quiz' && !question){
    showToast(' اكتب الموضوع اللي عايز اختبار عليه الأول','error');
    questionInput.focus();
    return;
  }
  if(!question && !selectedImage){showToast(' أدخل سؤالاً أو ارفق صورة أولاً','error');questionInput.focus();return;}
  if(question.length>500){showToast('السؤال طويل جداً','error');return;}

  document.querySelectorAll('.action-btn').forEach(b=>b.classList.remove('active-btn'));
  const activeBtn=document.querySelector(`[data-mode="${mode}"]`);
  if(activeBtn) activeBtn.classList.add('active-btn');

  const lessonId=parseInt(lessonSelect.value);
  const lesson=lessonId?LESSONS_DB.find(l=>l.id===lessonId):null;
  const payload = reuse
    ? Object.assign({}, reuse, {mode, question})
    : {question,mode,lesson:lesson||null,image:selectedImage||null,image_thumb:(selectedImage&&selectedThumb)||null,history:threadHistory.slice(-8),thread_id:window.__threadId||null};
  retryPayload={mode,payload}; lastMode=mode;

  setUIState('loading');
  loadingText.textContent = mode==='homework'
    ? 'المعلم الذكي بيحلّ ويصحّح الواجب…'
    : mode==='quiz'
    ? 'بيجهّز أسئلة الاختبار…'
    : (selectedImage
        ? 'المعلم الذكي بيحلل الصورة…'
        : ({explain:'المعلم الذكي يُعدّ الشرح…',summarize:'جاري التلخيص…',questions:'يُنشئ أسئلة الاختبار…'}[mode]||'جارٍ المعالجة…'));

  // ── بث الإجابة: النص بيظهر وهو بيتولّد بدل سبينر وبعدين كتلة نص واحدة ──
  const canStream = !selectedImage && mode !== 'quiz' && mode !== 'homework';
  if (canStream) {
    try {
      // لو البث ما ردّش بسرعة، بنقطعه ونروح للمسار العادي بدل ما الشاشة تقف
      const streamCtl = typeof AbortController === 'function' ? new AbortController() : null;
      let streamTimer = setTimeout(() => { if (streamCtl) streamCtl.abort(); }, 15000);
      const sres = await fetch('/ask-ai/stream', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question, mode, lesson: lesson || null, thread_id: window.__threadId || null }),
        signal: streamCtl ? streamCtl.signal : undefined
      });
      clearTimeout(streamTimer);
      streamTimer = null;
      const ctype = sres.headers.get('content-type') || '';
      if (sres.ok && sres.body && ctype.includes('text/event-stream')) {
        let acc = '', buf = '', failed = null, paintedAt = 0;
        responseBadge.textContent = MODE_LABELS[mode] || mode;
        responseBadge.className = 'response-badge';
        responseBody.innerHTML = '<span class="stream-caret"></span>';
        setUIState('response', { quiet: true });
        if (responseBody) responseBody.setAttribute('aria-busy', 'true');
        // المعادلة اللي لسه مفتوحة بتتشال من العرض لحد ما تقفل
        const streamSafe = (s) => {
          let out = s;
          const dd = (out.match(/\$\$/g) || []).length;
          if (dd % 2) out = out.slice(0, out.lastIndexOf('$$'));
          const single = (out.replace(/\$\$/g, '').match(/\$/g) || []).length;
          if (single % 2) { const i = out.lastIndexOf('$'); if (i > out.lastIndexOf('$$')) out = out.slice(0, i); }
          return out;
        };
        const paint = () => {
          responseBody.innerHTML = formatAiText(streamSafe(acc)) + '<span class="stream-caret"></span>';
          paintedAt = Date.now();
        };
        const reader = sres.body.getReader();
        const dec = new TextDecoder();
        while (true) {
          if (streamCtl) {
            if (streamTimer) clearTimeout(streamTimer);
            streamTimer = setTimeout(() => streamCtl.abort(), 25000);
          }
          const chunkRead = await reader.read();
          if (chunkRead.done) break;
          buf += dec.decode(chunkRead.value, { stream: true });
          let idx;
          while ((idx = buf.indexOf('\n\n')) >= 0) {
            const raw = buf.slice(0, idx);
            buf = buf.slice(idx + 2);
            const line = raw.trim();
            if (!line.startsWith('data:')) continue;
            let ev = null;
            try { ev = JSON.parse(line.slice(5).trim()); } catch { continue; }
            if (ev.d) { acc += ev.d; if (Date.now() - paintedAt > 45) paint(); }
            else if (typeof ev.replace === 'string') { acc = ev.replace; paint(); }
            else if (ev.error) failed = ev.error;
          }
        }
        if (streamTimer) { clearTimeout(streamTimer); streamTimer = null; }
        if (!acc.trim()) throw new Error(failed || 'empty stream');
        lastResponse = acc;
        rememberTurn(question, acc);
        responseBody.innerHTML = formatAiText(acc);
        setUIState('response');
        recordStreakActivity();
        if (isSimpleMode) openSimpleMode(lastResponse);
        if (a11yState.autoRead && lastResponse) speak(lastResponse, null);
        return;
      }
    } catch (streamErr) {
      // أي فشل أو تعليق في البث بيرجع للمسار العادي بدل ما يسيب شاشة فاضية
      if (typeof streamTimer !== 'undefined' && streamTimer) { clearTimeout(streamTimer); streamTimer = null; }
      setUIState('loading');
    }
  }

  try {
    const res = await fetch('/ask-ai', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const data=await res.json();
    if(!res.ok){
      // بنشيل نوع الفشل مع الخطأ عشان الواجهة تفرّق بين حد المعدل وعطل حقيقي
      const failErr=new Error(data.error||`خطأ من الخادم (${res.status})`);
      failErr.rateLimited=data.rate_limited||null;
      failErr.photo=!!data.photo;
      throw failErr;
    }

    if (mode === 'quiz') {
      responseActionsEl.classList.add('hidden');
      renderQuiz(data.quiz, { thread_id: data.thread_id, turn_id: data.turn_id });
      setUIState('response');
      recordStreakActivity();
      return;
    }
    responseActionsEl.classList.remove('hidden');

    let homeworkInfo=null;
    if(mode==='homework'){
      const parsed=stripHomeworkMarker(data.answer||'');
      lastResponse=parsed.clean;
      homeworkInfo={type:parsed.type,score:parsed.score};
    } else {
      lastResponse=data.answer||'';
    }
    rememberTurn(question, lastResponse);
    renderResponse(lastResponse,mode,homeworkInfo);
    setUIState('response');
    recordStreakActivity();
    if(isSimpleMode) openSimpleMode(lastResponse);
    if(a11yState.autoRead && lastResponse) speak(lastResponse, null);
  } catch(err) {
    // لو المعلم مشغول أو الخدمة وقعت، بنعرض رسالة عربية عادية في مكان الإجابة نفسها
    const raw = String(err && err.message || '');
    // حد المعدل الدقيقة للصور: مش عطل في الموديل، فبنقول للطالب يستنى قد إيه
    // جوه فقاعة الفشل نفسها (thread.js بيقرا العلمين دول)
    if (err && err.rateLimited === 'minute' && err.photo) {
      window.__thFailKind = 'photo-minute';
      window.__thFailText = raw || 'الصور محتاجة شوية وقت بين كل صورة، جرّب تاني بعد دقيقة.';
      errorMsg.textContent = '';
      setUIState('error');
      return;
    }
    // الحصة المجانية خلصت: بنقولها بصراحة ونفكّر إن الدروس والأسئلة والاختبارات شغالة
    if (/الحصة المجانية/.test(raw)) {
      renderResponse(raw, mode, null);
      setUIState('response');
      return;
    }
    const busy = /مشغول|غير متاح|503|502|504|429|quota|rate limit|AI Error|Server Error/i.test(raw);
    if (busy) {
      const msg = 'المعلم مشغول دلوقتي، جرّب تاني بعد شوية. 🙏';
      renderResponse(msg, mode, null);
      setUIState('response');
    } else {
      errorMsg.textContent = raw || 'حدث خطأ في الاتصال بالخادم.';
      setUIState('error');
    }
  }
}

// يفصل سطر الماركر الخاص بوضع "حلّ الواجب" (النوع/التقييم) عن باقي النص
function stripHomeworkMarker(text) {
  /* أي سطر بيبدأ بـ «النوع:» هو سطر الماركر، حتى لو الموديل كمّل كلام على نفس السطر.
     النوع المعروف (حل / تصحيح / غير واضح) بيتشال هو والتقييم بس، وباقي الكلام اللي على السطر بيفضل
     للطالب. نوع تاني مش معروف: السطر كله بيتشال ومفيش شريط. */
  text = typeof text === 'string' ? text : '';
  const m = text.match(/^\s*النوع:[ \t]*([^\n]*)/);
  if (!m) return { clean: text, type: null, score: null };
  const line = m[1];
  const known = line.match(/^(حل|تصحيح|غير واضحة?)(?![\u0621-\u064A])(?:\s*\|\s*التقييم:\s*(\d{1,2})\s*\/\s*10)?[ \t]*[،,:؛\-–.]*[ \t]*/);
  const rest = text.slice(m[0].length);
  if (!known) return { clean: rest.replace(/^\n+/, ''), type: null, score: null };
  const type = known[1].startsWith('غير') ? null : known[1];
  const after = line.slice(known[0].length);
  const clean = (after ? after + rest : rest.replace(/^\n+/, ''));
  return { clean, type, score: known[2] && type === 'تصحيح' ? parseInt(known[2], 10) : null };
}

// ── اختبار تفاعلي (Quiz) ────────────────────────────────────────
// الاختبار بيتنسخ كـ HTML جوّه الرد في الشاشة الجديدة، فاللي بيسمع للكليك
// مش الزرار الأصلي. بنحفظ الاختبار بمفتاح على الغلاف ونسمع للكليك من فوق.
const quizStore = {};
let quizSeq = 0;
document.addEventListener('click', function (e) {
  const btn = e.target && e.target.closest ? e.target.closest('.quiz-submit-btn') : null;
  if (!btn || btn.disabled) return;
  const wrap = btn.closest('.quiz-wrap');
  if (!wrap) return;
  const quiz = quizStore[wrap.getAttribute('data-quiz-id')];
  if (quiz) gradeQuiz(quiz, wrap);
});

/* الاختبار بيتحفظ على دوره في المحادثة (السيرفر): الأسئلة والإجابات والتصحيح.
   الكليك والتصحيح نفس الكود سواء الاختبار لسه متولّد أو مفتوح من محادثة قديمة */
function quizHtml(quiz, meta) {
  const quizId = 'qz' + (++quizSeq) + Date.now().toString(36);
  const questionsHtml = quiz.questions.map((q, qi) => `
    <div class="quiz-question-block" data-qindex="${qi}">
      <div class="quiz-question-num">سؤال ${qi+1} من ${quiz.questions.length}</div>
      <div class="quiz-question-text">${escapeHtml(q.question)}</div>
      <div class="quiz-options">
        ${q.options.map((opt, oi) => `
          <label class="quiz-option">
            <input type="radio" name="${quizId}-q${qi}" data-q="${qi}" value="${oi}">
            <span class="quiz-option-text">${escapeHtml(opt)}</span>
            <span class="quiz-option-icon" aria-hidden="true"></span>
          </label>`).join('')}
      </div>
      <div class="quiz-explanation hidden"></div>
    </div>`).join('');

  quizStore[quizId] = quiz;

  const ref = meta && meta.turn_id && meta.thread_id
    ? ` data-thread-id="${escapeHtml(meta.thread_id)}" data-turn-id="${escapeHtml(meta.turn_id)}"` : '';
  return `
    <div class="quiz-wrap" data-quiz-id="${quizId}"${ref}>
      <div class="quiz-topic"> ${escapeHtml(quiz.topic || '')}</div>
      ${questionsHtml}
      <button class="planner-generate-btn quiz-submit-btn"> صحّح إجاباتي</button>
      <div class="quiz-result hidden"></div>
    </div>`;
}

function renderQuiz(quiz, meta) {
  responseBadge.textContent = 'اختبار تفاعلي';
  responseBadge.className = 'response-badge badge-quiz';
  responseBody.innerHTML = quizHtml(quiz, meta);
}

/* بيرسم اختبار محفوظ جوّه عنصر (دور في المحادثة) برجوع الإجابات والنتيجة */
function mountQuiz(container, quiz, meta, answers, graded) {
  container.innerHTML = quizHtml(quiz, meta);
  const wrap = container.querySelector('.quiz-wrap');
  Object.keys(answers || {}).forEach(qi => {
    const el = wrap.querySelector(`input[data-q="${Number(qi)}"][value="${Number(answers[qi])}"]`);
    if (el) el.checked = true;
  });
  if (graded) gradeQuiz(quiz, wrap, true);
  return wrap;
}
window.mountQuiz = mountQuiz;

/* حفظ الإجابات على السيرفر: طلب ورا طلب بالترتيب، ومحاولة تانية لو فشل */
const quizQueues = new WeakMap();
function quizSync(wrap, graded) {
  const threadId = wrap.getAttribute('data-thread-id'), turnId = wrap.getAttribute('data-turn-id');
  if (!threadId || !turnId) return;
  const quiz = quizStore[wrap.getAttribute('data-quiz-id')];
  if (!quiz) return;
  const answers = {};
  quiz.questions.forEach((q, qi) => { const c = wrap.querySelector(`input[data-q="${qi}"]:checked`); if (c) answers[qi] = Number(c.value); });
  const send = () => fetch(`/api/thread/${encodeURIComponent(threadId)}/turn/${encodeURIComponent(turnId)}`, {
    method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ answers, graded: !!graded })
  }).then(r => { if (!r.ok) throw new Error('http ' + r.status); });
  const prev = quizQueues.get(wrap) || Promise.resolve();
  const next = prev.then(() => send().catch(() => new Promise(r => setTimeout(r, 1200)).then(send))).catch(() => {
    if (graded) showToast('نتيجتك ظاهرة هنا بس مش اتحفظت في المحادثة', 'error');
  });
  quizQueues.set(wrap, next);
}
document.addEventListener('change', function (e) {
  const r = e.target && e.target.matches && e.target.matches('.quiz-wrap input[type=radio]') ? e.target : null;
  if (!r) return;
  const wrap = r.closest('.quiz-wrap');
  if (wrap && !r.disabled) quizSync(wrap, false);
});

function gradeQuiz(quiz, wrapEl, restoring) {
  const wrap = wrapEl || document.querySelector('.quiz-wrap');
  if (!wrap) return;
  const total = quiz.questions.length;
  let score = 0;
  let allAnswered = true;

  quiz.questions.forEach((q, qi) => {
    const selected = wrap.querySelector(`input[data-q="${qi}"]:checked`);
    if (!selected) { allAnswered = false; return; }
  });

  if (!allAnswered) {
    showToast(' جاوب على كل الأسئلة الأول', 'error');
    return;
  }

  quiz.questions.forEach((q, qi) => {
    const selected = wrap.querySelector(`input[data-q="${qi}"]:checked`);
    const selectedIndex = Number(selected.value);
    const isCorrect = selectedIndex === q.correctIndex;
    if (isCorrect) score++;

    const block = wrap.querySelector(`.quiz-question-block[data-qindex="${qi}"]`);
    const options = block.querySelectorAll('.quiz-option');
    options.forEach((optEl, oi) => {
      optEl.classList.add('answered');
      const iconEl = optEl.querySelector('.quiz-option-icon');
      if (oi === q.correctIndex) { optEl.classList.add('correct'); iconEl.textContent = ''; }
      else if (oi === selectedIndex) { optEl.classList.add('incorrect'); iconEl.textContent = ''; }
      optEl.querySelector('input').disabled = true;
    });

    const explanationEl = block.querySelector('.quiz-explanation');
    explanationEl.textContent = `${isCorrect ? ' إجابة صحيحة —' : ' إجابة غير صحيحة —'} ${q.explanation || ''}`;
    explanationEl.classList.remove('hidden');
    explanationEl.classList.add(isCorrect ? 'correct-exp' : 'incorrect-exp');
    explanationEl.setAttribute('role', 'status');
  });

  const submitBtn = wrap.querySelector('.quiz-submit-btn');
  if (submitBtn) { submitBtn.disabled = true; submitBtn.textContent = 'تم التصحيح '; }

  const resultEl = wrap.querySelector('.quiz-result');
  const pct = Math.round(score / total * 100);
  const face = pct >= 80 ? '' : pct >= 50 ? '' : '';
  if (resultEl) {
    resultEl.innerHTML = `<div class="quiz-score-chip">${face} نتيجتك: ${score}/${total}</div>`;
    resultEl.classList.remove('hidden');
    resultEl.setAttribute('role', 'status');
    resultEl.setAttribute('aria-live', 'polite');
  }

  if (restoring) return;
  quizSync(wrap, true);

  if (currentUser) {
    /* النقاط كانت بتضيع في صمت لما التسجيل يفشل: محاولة تانية، وبعدها كلمة للطالب */
    const quizBody = JSON.stringify({ score, total, topic: quiz.topic || '' });
    const sendScore = () => fetch('/api/quiz/submit-score', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: quizBody
    }).then(r => { if (!r.ok) throw new Error('http ' + r.status); return r.json(); });
    const scoreOk = (data) => {
      if (data && data.ok) showToast(`+${arCount(data.bonusPoints, ['نقطة', 'نقطتان', 'نقاط', 'نقطة'])}! `, 'success');
    };
    sendScore().then(scoreOk).catch(() => {
      setTimeout(() => {
        sendScore().then(scoreOk).catch(() => {
          showToast('نتيجتك ظاهرة هنا بس مش اتسجلت في نقاطك — جرّب تسلّم الاختبار تاني', 'error');
        });
      }, 1500);
    });
  } else {
    showToast('سجّل دخول عشان نقاطك ونتيجتك تتحفظ ', '');
  }
}

// ── 10. RENDER RESPONSE ────────────────────────────────────────

// ── تحويل رد الموديل لنص منسّق: عناوين، نقاط، اقتباسات، وخط فاصل — من غير أي ماركداون خام ──
// ── 10a. المعادلات والكود: فورمة صغيرة بـ CSS، من غير أي مكتبة ──
// فكرة الشغل: بنسيب العربي زي ما هو، وبنلف أي رموز لاتينية أو رياضية
// في عنصر dir="ltr" مع unicode-bidi:isolate عشان السطر العربي ما يتكسرش.
const AR_TEXT = /[\u0600-\u06FF\u0750-\u077F]/;
const MATH_WORDS = /^(sin|cos|tan|cot|sec|csc|log|ln|lim|max|min|abs|sqrt|dx|dy|dt|deg|cm|mm|km|kg|ms|mol|rad|mod|gcd|lcm)$/i;
const MATH_OPERATORS = /[=<>≤≥±×÷√∫^]/;
const MATH_VALUES = /[0-9\u03b1-\u03c9π°²³]/;

function mathEsc(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

// x^2 → <sup>2</sup> ، H_2O → <sub>2</sub>
function mathScripts(html) {
  return String(html)
    .replace(/\^\{([^{}]{1,20})\}/g, '<sup>$1</sup>')
    .replace(/\^(-?[0-9A-Za-z+\-]{1,6})/g, '<sup>$1</sup>')
    .replace(/_\{([^{}]{1,20})\}/g, '<sub>$1</sub>')
    .replace(/_([0-9]{1,3})(?![0-9])/g, '<sub>$1</sub>');
}

// سطر كامل معادلة؟ (من غير عربي، وفيه عملية رياضية، ومفيهوش كلام إنجليزي)
function looksLikeFormula(line) {
  const s = String(line).replace(/[`*_]/g, '').trim();
  if (!s || s.length > 160) return false;
  if (AR_TEXT.test(s)) return false;
  if (/[:：]$/.test(s)) return false;
  if (!MATH_OPERATORS.test(s)) return false;
  const assignmentOnly = /^[A-Za-z\u03b1-\u03c9][A-Za-z0-9_^{}]*\s*=\s*.+$/.test(s);
  if (!MATH_VALUES.test(s) && !assignmentOnly) return false;
  if (s.split(/\s+/).length > 20) return false;
  const words = s.match(/[A-Za-z]{3,}/g) || [];
  if (words.some(w => !MATH_WORDS.test(w))) return false;
  return true;
}

// معادلة جوه سطر عربي: بنلف الجزء اللاتيني/الرياضي بس
const MATH_RUN = /(^|[^A-Za-z0-9\u0600-\u06FF(])([A-Za-z\u03b1-\u03c9][A-Za-z0-9_^{}]*\s*=\s*[^\n،؛<>\u0600-\u06FF$]{1,30}|\d+(?:\.\d+)?\s*[+\-×÷*/]\s*\d+(?:\.\d+)?\s*=\s*[^\n،؛<>\u0600-\u06FF$]{1,30})/g;
// رياضة جوه السطر: أوامر LaTeX بتترسم بـKaTeX، والباقي بالرموز البسيطة
function inlineMathHtml(tex) {
  let t = String(tex == null ? '' : tex);
  // علامات الاتجاه المخفية (RLM/LRM) بتكسر KaTeX
  t = t.replace(/[\u200e\u200f\u061c\u202a-\u202e]/g, '');
  // MATH_RUN بيقف عند أول حرف عربي، فممكن يسيب \text{ مفتوح من غير قفلة
  t = t.replace(/\\(text|mathrm|operatorname)\{[^{}]*$/, '').trim();
  if (window.katex && /\\[A-Za-z]+/.test(t) && !mathHasArabic(t)) {
    try {
      const html = window.katex.renderToString(t, { displayMode: false, throwOnError: false, strict: false, output: 'html' });
      if (html.indexOf('katex-error') === -1) return html;
    } catch (e) {}
  }
  return mathScripts(mathEsc(t));
}

function mathInline(html) {
  return String(html)
    .split(/(<code>[\s\S]*?<\/code>|\$\$[\s\S]*?\$\$|\\\[[\s\S]*?\\\]|\\\([\s\S]*?\\\)|\$[^$\n]{1,400}\$)/g)
    .map((chunk, i) => {
      if (i % 2 === 1) return chunk;
      const store = [];
      const iso = (txt) => {
        store.push('<span class="math-inline" dir="ltr">' + inlineMathHtml(txt) + '</span>');
        return '\u0001' + (store.length - 1) + '\u0001';
      };
      const UNITS = 'm\\/s\\^?2?|km\\/h\\^?2?|kg\\/m\\^?3?|N\\/m\\^?2?|cm\\/s\\^?2?|mol\\/L|m\\/s';
      const out = chunk
        // 1) قوسين حوالين معادلة: ( ... ) أو [ ... ] كوحدة واحدة عشان الأقواس متتقلبش
        .replace(/([\(\[])([^()\[\]\n]{1,60}?=[^()\[\]\n]{1,60}?)([\)\]])/g, (m, open, inner, close) => {
          if (/[\u0600-\u06FF]/.test(inner) || !/[A-Za-z0-9]/.test(inner)) return m;
          return iso(open + inner.trim() + close);
        })
        // 2) معادلة جوه سطر عربي
        .replace(MATH_RUN, (m, pre, run) => {
          const trail = (run.match(/\s+$/) || [''])[0];
          return pre + iso(run.trim()) + trail;
        })
        // 3) رقم + وحدة قياس (8 m/s ، 9.8 m/s^2)
        .replace(new RegExp('(^|[^A-Za-z0-9\\u0600-\\u06FF/])(\\d+(?:\\.\\d+)?\\s?(?:' + UNITS + '))', 'g'),
          (m, pre, tok) => pre + iso(tok))
        // 4) رمز برمز أس/تحت السطر، ولو وراه وحدة قياس تتلف معاه
        .replace(new RegExp('(^|[^A-Za-z0-9\\u0600-\\u06FF(])((?:\\([A-Za-z0-9+*/.\\- ]{1,18}\\)|[A-Za-z0-9{}]{1,24})[\\^_][A-Za-z0-9{}()\\-]{1,12})(\\s?(?:' + UNITS + '))?', 'g'),
          (m, pre, tok, unit) => pre + iso(tok + (unit || '')));
      return out.replace(/\u0001(\d+)\u0001/g, (m, n) => store[Number(n)]);
    })
    .join('');
}

function inlineMd(str) {
  const html = String(str)
    // $...$ بيفضل زي ما هو عشان KaTeX يرسمه في renderMathHtml، إلا لو جواه عربي (ده مش رياضة)
    .replace(/(^|[^$])\$([^$\n]{1,80})\$(?!\$)/g, (m, pre, body) => /[\u0600-\u06FF]/.test(body) ? pre + body : m)
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>')
    .replace(/`([^`]+)`/g, '<code>$1</code>');
  return mathInline(html);
}

// ── رسم المعادلات: KaTeX محلي، ولو فشل أي جزء بيرجع نص عادي ──
function latexCleanup(html) {
  let out = String(html);
  out = out.replace(/\\text\{([^{}]{1,40})\}/g, '$1');
  out = out.replace(/\\mathrm\{([^{}]{1,40})\}/g, '$1');
  out = out.replace(/\\times/g, '×').replace(/\\div/g, '÷').replace(/\\cdot/g, '·');
  out = out.replace(/\\frac\{([^{}]{1,40})\}\{([^{}]{1,40})\}/g, '($1)/($2)');
  out = out.replace(/\\left|\\right/g, '');
  out = out.replace(/\\\\/g, ' ');
  out = out.replace(/\\[,;:! ]/g, ' ');
  return out;
}

// حارس: أي معادلة فيها حروف عربي متتسلمش لـ KaTeX خالص.
// KaTeX مش بيعرف العربي، فبيطلع رموز حمرا أو بيلخبط ترتيب الكلام.
// بنشيل أوامر LaTeX ونسيبها نص عادي، فتظهر مقروءة بدل ما تظهر مكسورة.
const ARABIC_IN_MATH = /[\u0600-\u06FF]/;
function mathHasArabic(tex) { return ARABIC_IN_MATH.test(String(tex || '')); }

// بنحوّل المعادلة لنص عادي مقروء: نشيل أوامر LaTeX، ونحوّل الأسس لرموز مرتفعة
const SUP_MAP = { '0': '\u2070', '1': '\u00b9', '2': '\u00b2', '3': '\u00b3', '4': '\u2074', '5': '\u2075', '6': '\u2076', '7': '\u2077', '8': '\u2078', '9': '\u2079', '-': '\u207b' };
// أي كلمة عربي جوه المعادلة وبره \text بتتلف في \text بمسافات حوالينها
function wrapStrayArabic(tex) {
  return String(tex || '').split(/(\\(?:text|mathrm|operatorname)\{[^{}]*\})/g).map(part => {
    if (/^\\(?:text|mathrm|operatorname)\{/.test(part)) return part;
    // بناخد الأس اللي بعد الكلمة معاها، عشان ^2 تفضل لازقة في اللي قبلها وميحصلش خطأ
    return part.replace(/[\u0600-\u06FF](?:[\u0600-\u06FF\s\/.,\-]*[\u0600-\u06FF])?(\s*\^\{[^{}]*\}|\s*\^[-\w]+)?/g, (m, sup) => {
      const run = sup ? m.slice(0, m.length - sup.length) : m;
      return '\\,\\text{' + run.trim() + '}' + (sup ? sup.replace(/\s+/g, '') : '') + '\\,';
    });
  }).join('');
}

function plainMath(tex) {
  let s = latexCleanup(String(tex || ''));
  s = s.replace(/\^\s*\{?(-?\d+)\}?/g, (m, g) => g.split('').map(c => SUP_MAP[c] || c).join(''));
  // كل كلمة عربي في عزلتها، عشان الترتيب ميتلخبطش لما يكون فيه / أو أقواس بينهم
  s = s.replace(/[\u0600-\u06FF](?:[\u0600-\u06FF\s\/.,\-]*[\u0600-\u06FF])?/g, run => '<bdi dir="rtl">' + run.trim() + '</bdi>');
  s = s.replace(/\s{2,}/g, ' ').trim();
  return s;
}

function renderMathHtml(html) {
  if (!html) return html;
  let out = String(html);
  if (window.katex) {
    const draw = (rawTex, display) => {
      // علامات الاتجاه المخفية بتكسر KaTeX
      const tex = String(rawTex == null ? '' : rawTex).replace(/[\u200e\u200f\u061c\u202a-\u202e]/g, '');
      const hasAr = mathHasArabic(tex);
      const plain = () => '<span class="math-plain" dir="ltr">' + plainMath(tex) + '</span>';
      const opts = { displayMode: display, throwOnError: false, strict: false, output: 'html' };
      try {
        if (!hasAr) return window.katex.renderToString(tex, opts);
        // العربي اللي بره \text بيتلف في \text قبل KaTeX، وبعدين لو KaTeX لسه زعلان
        // (رموز حمرا) بنسيبها نص عادي مقروء بدل ما الطالب يشوف معادلة مكسورة.
        const wrapped = wrapStrayArabic(tex);
        const html = window.katex.renderToString(wrapped, opts);
        if (html.indexOf('katex-error') !== -1) return plain();
        return html;
      } catch (e) {
        return hasAr ? plain() : latexCleanup(tex);
      }
    };
    const block = (tex) => '<span class="math-block" dir="ltr">' + draw(tex, true) + '</span>';
    out = out.replace(/\$\$([\s\S]{1,600}?)\$\$/g, (m, t) => block(t));
    out = out.replace(/\\\[([\s\S]{1,600}?)\\\]/g, (m, t) => block(t));
    out = out.replace(/\\\(([\s\S]{1,600}?)\\\)/g, (m, t) => draw(t, false));
    out = out.replace(/(^|[^\\$])\$([^$]{1,400})\$/g, (m, p, t) => p + draw(t, false));
  }
  return latexCleanup(out);
}

function formatAiText(raw) { return renderMathHtml(formatAiTextRaw(raw)); }

function formatAiTextRaw(raw) {
  /* نص الموديل ممكن يوصل فيه وسم HTML خام: بنفك الترميز اللي جاي من السيرفر وبعدين نهرّب كله،
     فأي وسم بيظهر في النتيجة يكون وسم إحنا اللي كتبناه، مش وسم جاي من الإجابة */
  let t = escapeHtml(String(raw || '')
    .replace(/&gt;/g, '>').replace(/&lt;/g, '<').replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'").replace(/&amp;/g, '&'))
    .replace(/\r\n?/g, '\n');
  const lines = t.split('\n');
  const out = [];
  let list = null;
  let code = null;   // { lang, buf } — كتلة كود مفتوحة
  const closeList = () => { if (list) { out.push('<ul>' + list.join('') + '</ul>'); list = null; } };
  const flushCode = () => {
    if (!code) return;
    const label = code.lang ? '<span class="code-lang">' + escapeHtml(code.lang) + '</span>' : '';
    out.push('<div class="code-block">' + label + '<pre dir="ltr"><code>' + code.buf.join('\n') + '</code></pre></div>');
    code = null;
  };
  for (let ln = 0; ln < lines.length; ln++) {
    const rawLine = lines[ln];
    const trimmed = rawLine.trim();
    const fence = trimmed.match(/^```\s*([A-Za-z0-9+#._-]{0,14})\s*$/);
    if (code) {
      if (fence) flushCode();
      else code.buf.push(rawLine);
      continue;
    }
    if (fence) { closeList(); code = { lang: fence[1] || '', buf: [] }; continue; }
    const line = trimmed;
    if (!line) { closeList(); continue; }
    if (/^([-*_=])\1{2,}$/.test(line)) { closeList(); out.push('<hr>'); continue; }
    if (/^>/.test(line)) { closeList(); out.push('<blockquote>' + inlineMd(line.replace(/^>\s?/, '')) + '</blockquote>'); continue; }
    const h = line.match(/^#{1,6}\s*(.+)$/);
    if (h) { closeList(); out.push('<h3>' + inlineMd(h[1]) + '</h3>'); continue; }
    const li = line.match(/^(?:[-•*+]|\d+[.)])\s+(.+)$/);
    if (li) { (list = list || []).push('<li>' + inlineMd(li[1]) + '</li>'); continue; }
    // جدول ماركداون: سطر |...| وتحته سطر فاصل |---|---|
    if (/^\|/.test(line) && ln + 1 < lines.length && /^\|[:\-\s|]+\|?$/.test(lines[ln + 1].trim())) {
      closeList();
      const cells = (row) => row.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map(c => c.trim());
      const head = cells(line);
      const rows = [];
      let j = ln + 2;
      while (j < lines.length && /^\|/.test(lines[j].trim())) { rows.push(cells(lines[j].trim())); j++; }
      ln = j - 1;
      const cellDir = (c) => (/[A-Za-z0-9]/.test(c) && !/[\u0600-\u06FF]/.test(c)) ? ' dir="ltr"' : '';
      out.push('<div class="answer-table-wrap"><table class="answer-table"><thead><tr>' +
        head.map(c => '<th' + cellDir(c) + '>' + inlineMd(c) + '</th>').join('') + '</tr></thead><tbody>' +
        rows.map(r => '<tr>' + r.map(c => '<td' + cellDir(c) + '>' + inlineMd(c) + '</td>').join('') + '</tr>').join('') +
        '</tbody></table></div>');
      continue;
    }
    if (looksLikeFormula(line)) {
      closeList();
      out.push('<div class="math-block" dir="ltr">' + mathScripts(mathEsc(line)) + '</div>');
      continue;
    }
    closeList();
    out.push('<p>' + inlineMd(line) + '</p>');
  }
  flushCode();
  closeList();
  return out.join('');
}

/* شريط التقييم/الحل لوضع حلّ الواجب: نفس الشكل في الإجابة الجديدة وفي المحادثة لما تتفتح تاني */
function homeworkChipHtml(homeworkInfo) {
  let scoreChipHtml = '';
  if (homeworkInfo) {
    if (homeworkInfo.type === 'تصحيح' && homeworkInfo.score !== null) {
      const score = homeworkInfo.score;
      const level = score>=8 ? 'score-good' : score>=5 ? 'score-mid' : 'score-low';
      const face  = score>=8 ? '' : score>=5 ? '' : '';
      scoreChipHtml = `<div class="score-chip ${level}">
        <span class="score-chip-num">${face} ${score}/10</span>
        <span class="score-chip-label">تقييم إجابتك</span>
      </div>`;
    } else if (homeworkInfo.type === 'حل') {
      scoreChipHtml = `<div class="score-chip score-good">
        <span class="score-chip-num"></span>
        <span class="score-chip-label">تم حلّ المسألة خطوة بخطوة</span>
      </div>`;
    }
  }
  return scoreChipHtml;
}

function renderResponse(text,mode,homeworkInfo) {
  responseBadge.textContent=MODE_LABELS[mode]||mode;
  responseBadge.className='response-badge';
  if(mode==='summarize') responseBadge.classList.add('badge-summarize');
  if(mode==='questions') responseBadge.classList.add('badge-questions');
  if(mode==='homework')  responseBadge.classList.add('badge-homework');

  const scoreChipHtml = mode === 'homework' ? homeworkChipHtml(homeworkInfo) : '';

  responseBody.innerHTML = scoreChipHtml + formatAiText(text);
}

// ── 11. UI STATES ──────────────────────────────────────────────
/* الإعلان لقارئ الشاشة: منطقة واحدة مخفية بصريًا بتتكلم لما الحالة تتغير.
   قبل كده كان #responseBody نفسه aria-live=polite، والبث بيحط جواه نص جزء جزء،
   فقارئ الشاشة كان بيقرا شذرات متقطعة ومحدش يقول للطالب «الرد جاهز» ولا
   «الاختبار جاهز». النص بيتكتب في #responseBody من غير إعلان (aria-live=off)،
   والإعلان الحقيقي بيطلع من هنا مرة واحدة. */
function announce(text) {
  const live = document.getElementById('a11yLive');
  if (!live || !text) return;
  /* نفس الجملة مرتين ورا بعض مش بتتعلن تاني، فبنمسح الأول */
  live.textContent = '';
  setTimeout(() => { live.textContent = text; }, 60);
}

function setUIState(state, opts) {
  [loadingState,emptyState,responseContent,errorState].forEach(el=>el.classList.add('hidden'));
  if(state==='loading')  loadingState.classList.remove('hidden');
  if(state==='empty')    emptyState.classList.remove('hidden');
  if(state==='response') responseContent.classList.remove('hidden');
  if(state==='error')    errorState.classList.remove('hidden');

  /* aria-busy على مكان الإجابة: قارئ الشاشة يعرف إن المحتوى لسه بيتغيّر */
  if (responseBody) responseBody.setAttribute('aria-busy', state === 'loading' ? 'true' : 'false');

  /* البث بينادي الدالة دي مرتين: أول ما يبدأ (ومفيش نص لسه) ولما يخلص. لو إعلنّا
     في المرة الأولى، قارئ الشاشة بيسمع «الرد جاهز» وبعدها الجملة كاملة —
     إعلانين لحالة واحدة. المرة الأولى بتتنادى بـ quiet، والإعلان بيطلع مرة واحدة مع النص. */
  if (opts && opts.quiet) return;

  if (state === 'loading') announce('بيتم تحضير الرد…');
  else if (state === 'response') {
    const quiz = document.querySelector('.quiz-card');
    const shown = (responseBody && (responseBody.innerText || responseBody.textContent)) || lastResponse || '';
    let text = String(shown).replace(/\s+/g, ' ').trim();
    /* لو اللي رجع بيانات مش كلام (زي JSON)، مش بنقرا للطالب أقواس */
    if (/^[[{]/.test(text)) text = '';
    announce(quiz ? 'الاختبار جاهز' : text ? 'الرد جاهز: ' + text.slice(0, 160) : 'الرد جاهز');
  } else if (state === 'error') {
    announce((errorMsg && errorMsg.textContent) || 'حدث خطأ، جرّب تاني');
  }
}

// ── 12. BUTTONS ────────────────────────────────────────────────
explainBtn.addEventListener('click',   ()=>askAI('explain'));
summarizeBtn.addEventListener('click', ()=>askAI('summarize'));
questionsBtn.addEventListener('click', ()=>askAI('questions'));
homeworkBtn.addEventListener('click', ()=>askAI('homework'));
quizBtn.addEventListener('click', ()=>askAI('quiz'));
retryBtn.addEventListener('click', ()=>{ if(retryPayload) askAI(retryPayload.mode, retryPayload.payload); });

// ── 13. لوحة سهولة الوصول الشاملة ────────────────────────────────
const A11Y_KEY = 'aiTeacherA11ySettings';
const FONT_LEVELS = [null, 'a11y-font-lg', 'a11y-font-xl']; // 0=عادي 1=كبير 2=أكبر
let a11yState = { master:false, fontLevel:0, speed:'normal', dyslexia:false, grayscale:false, cursor:false, opaque:false, ruler:false, underline:false, autoRead:false, manualVoiceURI:null, switchScan:false };

const A11Y_DEFAULTS = Object.assign({}, a11yState);
function loadA11yState() {
  try {
    const saved = JSON.parse(localStorage.getItem(A11Y_KEY) || '{}');
    a11yState = { ...a11yState, ...saved };
  } catch {}
}
function saveA11yState() {
  try { localStorage.setItem(A11Y_KEY, JSON.stringify(a11yState)); } catch {}
  if (window.A11ySync) window.A11ySync.push();
}
function setSwitch(btn, on) { btn.setAttribute('aria-checked', on ? 'true' : 'false'); }

/* ── شريط القراءة على الموقع نفسه ──
   المفتاح ده كان موجود في صفحة سهولة الوصول بس، فكان بيتحفظ في التخزين
   ومش بيعمل أي حاجة على الشاشات التانية. بقى هنا بنفس العنصر ونفس الكلاس. */
let rulerPointerBound = false;
function ensureRuler() {
  let r = document.getElementById('accRuler');
  if (!r) {
    r = document.createElement('div');
    r.id = 'accRuler';
    r.setAttribute('aria-hidden', 'true');
    document.body.appendChild(r);
  }
  return r;
}
function syncRuler() {
  const on = !!a11yState.ruler;
  document.documentElement.classList.toggle('a11y-ruler', on);
  if (!on) return;
  ensureRuler();
  if (rulerPointerBound) return;
  rulerPointerBound = true;
  const placeRuler = (y) => {
    (document.getElementById('accRuler') || ensureRuler()).style.top = (y - 22) + 'px';
  };
  document.addEventListener('pointermove', (e) => {
    if (!a11yState.ruler) return;
    placeRuler(e.clientY);
  }, { passive: true });
  /* لمس: نفس الشريط يتبع الإصبع، من غير ما يمنع السكرول */
  document.addEventListener('touchmove', (e) => {
    if (!a11yState.ruler || !e.touches || !e.touches.length) return;
    placeRuler(e.touches[0].clientY);
  }, { passive: true });
  /* كيبورد: الأسهم تحرك الشريط، Home/End لأوله وآخره */
  document.addEventListener('keydown', (e) => {
    if (!a11yState.ruler) return;
    const t = e.target;
    if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName || ''))) return;
    const r = document.getElementById('accRuler') || ensureRuler();
    const cur = parseFloat(r.style.top) || 0;
    const max = Math.max(0, window.innerHeight - 44);
    let next = null;
    if (e.key === 'ArrowUp') next = cur - 24;
    else if (e.key === 'ArrowDown') next = cur + 24;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = max;
    if (next === null) return;
    e.preventDefault();
    r.style.top = Math.max(0, Math.min(max, next)) + 'px';
  });
}

function applyA11yState() {
  const html = document.documentElement;
  html.classList.toggle('a11y-mode', a11yState.master);
  FONT_LEVELS.forEach(cls => { if (cls) html.classList.remove(cls); });
  if (FONT_LEVELS[a11yState.fontLevel]) html.classList.add(FONT_LEVELS[a11yState.fontLevel]);
  html.classList.toggle('a11y-dyslexia', a11yState.dyslexia);
  html.classList.toggle('a11y-grayscale', a11yState.grayscale);
  html.classList.toggle('a11y-big-cursor', a11yState.cursor);
  html.classList.toggle('a11y-opaque', a11yState.opaque);
  html.classList.toggle('a11y-underline', a11yState.underline);
  html.classList.toggle('a11y-contrast', !!a11yState.contrast);
  html.classList.toggle('a11y-spacing', !!a11yState.spacing);
  html.classList.toggle('a11y-reduce-motion', !!a11yState.reduceMotion);
  html.classList.toggle('a11y-hide-images', !!a11yState.hideImages);
  html.classList.toggle('a11y-cb', !!a11yState.colorBlind);
  html.classList.toggle('a11y-bold', !!a11yState.boldText);
  html.classList.toggle('a11y-tap', !!a11yState.bigTargets);
  html.classList.toggle('a11y-speak-focus', !!a11yState.speakFocus);
  ttsRate = a11yState.speed === 'slow' ? 0.65 : a11yState.speed === 'fast' ? 1.25 : 0.9;
  syncRuler();


  toggleReadingRuler(a11yState.ruler);
  if (a11yState.switchScan && !switchScan.active) startSwitchScan();
  else if (!a11yState.switchScan && switchScan.active) stopSwitchScan();
}

// ── وضع المسح بمفتاح واحد (Single-Switch Scanning Access) ──────
// أداة مساعدة احترافية لذوي الإعاقة الحركية الشديدة اللي مقدرش يستخدموا
// ماوس أو كيبورد عادي — كل عناصر الصفحة بتضيء أوتوماتيك واحد واحد بالدور،
// وضغطة واحدة بس (مسافة أو نقرة في أي مكان) بتفعّل اللي مضيء دلوقتي.
const switchScan = { active:false, elements:[], index:-1, timer:null, speedMs:2000 };

function getScannableElements() {
  const sel = 'button:not([disabled]), a[href], input:not([disabled]):not([type="hidden"]), select:not([disabled]), [role="switch"]';
  return Array.from(document.querySelectorAll(sel)).filter(el => {
    if (el.closest('.a11y-switch-scan-indicator')) return false; // متضيئش شريط المسح نفسه
    const rect = el.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return false;
    const style = window.getComputedStyle(el);
    if (style.visibility === 'hidden' || style.display === 'none') return false;
    if (el.closest('.hidden')) return false;
    const overlayParent = el.closest('.auth-overlay,.voice-overlay,.simple-overlay,.streak-celebrate-overlay,.a11y-panel-overlay');
    if (overlayParent && overlayParent.classList.contains('hidden')) return false;
    return true;
  });
}

function clearScanHighlight() {
  const cur = switchScan.elements[switchScan.index];
  if (cur) cur.classList.remove('switch-scan-highlight');
}

function advanceScan() {
  clearScanHighlight();
  switchScan.elements = getScannableElements(); // نعيد الفحص كل مرة لأن محتوى الصفحة ممكن يتغيّر
  if (!switchScan.elements.length) return;
  switchScan.index = (switchScan.index + 1) % switchScan.elements.length;
  const el = switchScan.elements[switchScan.index];
  el.classList.add('switch-scan-highlight');
  el.scrollIntoView({ block: 'center', behavior: 'smooth' });
}

function activateScanElement() {
  const el = switchScan.elements[switchScan.index];
  if (!el) return;
  clearScanHighlight();
  el.click();
  // نديله فرصة صغيرة إن أي نافذة/تبويب جديد يفتح قبل ما نكمّل المسح فيه
  setTimeout(advanceScan, 400);
}

function startSwitchScan() {
  switchScan.active = true;
  switchScan.index = -1;
  a11ySwitchScanIndicator.classList.remove('hidden');
  advanceScan();
  switchScan.timer = setInterval(advanceScan, switchScan.speedMs);
}
function stopSwitchScan() {
  switchScan.active = false;
  clearInterval(switchScan.timer);
  clearScanHighlight();
  a11ySwitchScanIndicator.classList.add('hidden');
}

document.addEventListener('keydown', (e) => {
  if (!switchScan.active) return;
  if (e.code === 'Space' || e.key === 'Enter') { e.preventDefault(); activateScanElement(); }
});
document.addEventListener('click', (e) => {
  if (!switchScan.active) return;
  if (e.target.closest('.a11y-switch-scan-indicator')) return; // زرار الإيقاف له تصرفه الطبيعي
  if (e.target === switchScan.elements[switchScan.index]) return; // نقر مباشر على العنصر نفسه، سيبه يشتغل عادي
  e.preventDefault();
  activateScanElement();
}, true);


a11ySwitchScanStop.addEventListener('click', () => { a11yState.switchScan = false; saveA11yState(); stopSwitchScan(); });


loadA11yState();
applyA11yState();
/* إعدادات الحساب وصلت من جهاز تاني: نرجع للقيم الأصلية ونطبّق اللي اتحفظ */
window.addEventListener('a11y-synced', () => {
  a11yState = Object.assign({}, A11Y_DEFAULTS);
  loadA11yState();
  applyA11yState();
  isSimpleMode = a11yState.master;
});
isSimpleMode = a11yState.master; // التوافق مع منطق "الوضع المبسّط" الأصلي لعرض إجابات الـ AI

// زر ذوي الإعاقة بقى لينك حقيقي لصفحة سهولة الوصول (كان زرار وبيتحوّل بالجافاسكريبت،
// وده كان بيدي قارئ الشاشة دور «لينك» على زرار ومعه aria-pressed مش مسموح عليه)





// مسطرة تتبّع القراءة — بتتحرك مع الماوس ولوحة المفاتيح (تفيد عسر القراءة وصعوبات التركيز)
function toggleReadingRuler(on) {
  a11yReadingRuler.classList.toggle('hidden', !on);
  if (on) document.addEventListener('pointermove', moveReadingRuler, { passive: true });
  else document.removeEventListener('pointermove', moveReadingRuler);
}
function moveReadingRuler(e) {
  a11yReadingRuler.style.top = (e.clientY - 19) + 'px';
}



simpleClose.addEventListener('click', ()=>{ simpleOverlay.classList.add('hidden'); window.speechSynthesis&&window.speechSynthesis.cancel(); isSpeaking=false; });
simpleTtsBtn.addEventListener('click', ()=>speak(lastResponse,simpleTtsBtn));

function openSimpleMode(text) {
  const plain=text.replace(/#+\s/g,'').replace(/\*\*/g,'').replace(/\*/g,'').replace(/^[-•*]\s/gm,'• ').trim();
  simpleContent.textContent=plain; simpleOverlay.classList.remove('hidden');
}

// ── 14. LESSONS GRID ───────────────────────────────────────────
function renderLessonsGrid() {
  lessonsGrid.innerHTML='';
  LESSONS_DB.forEach(lesson=>{
    const card=document.createElement('div'); card.className='lesson-grid-card';
    card.innerHTML=`
      <div class="lgc-subject">${SUBJECT_NAMES[lesson.subject]||lesson.subject}</div>
      <div class="lgc-title">${lesson.lesson}</div>
      <div class="lgc-grade">الصف ${getGradeLabel(lesson.grade)}</div>
      <div class="lgc-snippet">${lesson.content}</div>
      <button class="lgc-use-btn">استخدم هذا الدرس →</button>
    `;
    card.querySelector('.lgc-use-btn').addEventListener('click',()=>useLesson(lesson));
    lessonsGrid.appendChild(card);
  });
}

function useLesson(lesson) {
  document.querySelector('[data-tab="ask"]').click();
  gradeSelect.value=lesson.grade; subjectSelect.value=lesson.subject; populateLessons();
  setTimeout(()=>{ lessonSelect.value=lesson.id; lessonSelect.dispatchEvent(new Event('change')); showToast(' تم تحميل الدرس','success'); document.querySelector('.question-card').scrollIntoView({behavior:'smooth'}); },50);
}

function getGradeLabel(grade) {
  const L={"1":"الأول الابتدائي","2":"الثاني الابتدائي","3":"الثالث الابتدائي","4":"الرابع الابتدائي","5":"الخامس الابتدائي","6":"السادس الابتدائي","7":"الأول الإعدادي","8":"الثاني الإعدادي","9":"الثالث الإعدادي","10":"الأول الثانوي","11":"الثاني الثانوي","12":"الثالث الثانوي"};
  return L[grade]||grade;
}

// ── 15. TOAST ─────────────────────────────────────────────────
let toastTimeout;
/* رسالة واحدة بس بتظهر في نفس الوقت. قبل كده أي رسالة جديدة كانت بتمسح اللي
   قبلها في نص الثانية، وده معناه إن رسالة الخطأ ممكن تختفي قبل ما تتقرا.
   اللي بييجي والرسالة شغالة بيستنى دوره (٣ على الأكثر، عشان ما يبقاش طابور). */
const toastQueue=[];
function showToast(msg,type='') {
  if(!msg) return;
  if(toast.classList.contains('show')){ if(toastQueue.length<3) toastQueue.push([msg,type]); return; }
  paintToast(msg,type);
}
function paintToast(msg,type) {
  clearTimeout(toastTimeout); toast.textContent=msg; toast.className=`toast show ${type}`;
  toastTimeout=setTimeout(()=>{
    toast.classList.remove('show');
    const next=toastQueue.shift();
    if(next) setTimeout(()=>paintToast(next[0],next[1]),160);
  },3000);
}

// ── 16. KEYBOARD ──────────────────────────────────────────────
document.addEventListener('keydown', e=>{
  if((e.ctrlKey||e.metaKey)&&e.key==='Enter'){e.preventDefault();askAI('explain');}
  if(e.key==='Escape'){simpleOverlay.classList.add('hidden');window.speechSynthesis&&window.speechSynthesis.cancel();}
});

// ── 17. INIT ──────────────────────────────────────────────────
setUIState('empty');
if('speechSynthesis' in window) ensureVoicesLoaded(); // نبدأ تحميل الأصوات بدري من فتح الصفحة
console.log('%c  AI Teacher Hub – قادة مدارس الجمهورية ','background:#2552be;color:#fff;font-size:14px;padding:8px 16px;border-radius:8px;');

/* ══════════════════════════════════════════════════════════════
   18. إضافات سهولة الوصول: تباين عالي، تباعد نص، تقليل حركة
   ══════════════════════════════════════════════════════════════ */
(function initExtraA11yToggles() {
  const pairs = [
    ['a11yContrastToggle', 'contrast', 'تم تشغيل التباين العالي', 'تم إيقاف التباين العالي'],
    ['a11ySpacingToggle',  'spacing',  'تم تشغيل تباعد النص', 'تم إيقاف تباعد النص'],
    ['a11yMotionToggle',   'reduceMotion', 'تم تقليل الحركة في الموقع', 'رجعت الحركة الطبيعية']
  ];

  pairs.forEach(([id, key, onMsg, offMsg]) => {
    const btn = document.getElementById(id);
    if (!btn) return;
    btn.addEventListener('click', () => {
      a11yState[key] = !a11yState[key];
      applyA11yState();
      saveA11yState();
      showToast(a11yState[key] ? onMsg : offMsg, 'success');
    });
  });
})();

/* ══════════════════════════════════════════════════════════════
   19. النوافذ المنبثقة: حبس التركيز جواها، Escape يقفلها،
       والتركيز بيرجع لمكانه بعد ما تقفل. (كان موجود للوحة
       سهولة الوصول بس، والنوافذ التانية كانت بتسيب التركيز
       يهرب لورا الصفحة.)
   ══════════════════════════════════════════════════════════════ */
(function initModalA11y() {
  const MODAL_IDS = ['authOverlay', 'voiceOverlay', 'simpleOverlay', 'streakCelebrateOverlay', 'moreSheet', 'threadSheet'];
  const CLOSERS = {
    authOverlay: () => { if (typeof closeAuthModal === 'function') closeAuthModal(); },
    voiceOverlay: () => { if (typeof voiceClose !== 'undefined' && voiceClose) voiceClose.click(); },
    simpleOverlay: () => { simpleOverlay.classList.add('hidden'); window.speechSynthesis && window.speechSynthesis.cancel(); isSpeaking = false; },
    streakCelebrateOverlay: () => { streakCelebrateOverlay.classList.add('hidden'); },
    moreSheet: () => { const s = document.getElementById('moreSheet'); if (s) s.classList.add('hidden'); },
    threadSheet: () => { const s = document.getElementById('threadSheet'); if (s) s.classList.add('hidden'); }
  };

  /* الأسطح بتتخلق بعد التحميل (سطح المحادثات في thread.js)، فبنقراها وقت الحاجة
     مش مرة واحدة وقت التحميل */
  const getModals = () => MODAL_IDS
    .map(id => document.getElementById(id))
    .filter(Boolean);

  const isOpen = (el) => el && !el.classList.contains('hidden');

  const focusablesIn = (el) => Array.from(el.querySelectorAll(
    'button:not([disabled]), [href], input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
  )).filter(node => node.offsetWidth || node.offsetHeight || node.getClientRects().length);

  let lastFocused = null;

  // حبس التركيز: Tab و Shift+Tab بيلفّوا جوه النافذة المفتوحة
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Tab') return;
    const open = getModals().filter(isOpen);
    if (!open.length) return;
    const modal = open[open.length - 1];
    const items = focusablesIn(modal);
    if (!items.length) return;
    const first = items[0], last = items[items.length - 1];
    if (e.shiftKey && (document.activeElement === first || !modal.contains(document.activeElement))) {
      e.preventDefault(); last.focus();
    } else if (!e.shiftKey && (document.activeElement === last || !modal.contains(document.activeElement))) {
      e.preventDefault(); first.focus();
    }
  });

  // Escape يقفل النافذة المفتوحة (ما عدا لوحة سهولة الوصول، ليها معالجها)
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    const open = getModals().filter(isOpen);
    if (!open.length) return;
    const modal = open[open.length - 1];
    if (CLOSERS[modal.id]) { CLOSERS[modal.id](); }
  });

  // أول ما نافذة تفتح: سجّل مكان التركيز وانقله لجواها. ولما تقفل: رجّعه.
  const observer = new MutationObserver((mutations) => {
    mutations.forEach((m) => {
      const el = m.target;
      if (!el.classList) return;
      if (isOpen(el)) {
        if (!el.dataset.a11yFocusSeen) {
          lastFocused = document.activeElement;
          el.dataset.a11yFocusSeen = '1';
          const items = focusablesIn(el);
          if (items.length) setTimeout(() => items[0].focus(), 60);
        }
      } else if (el.dataset.a11yFocusSeen) {
        delete el.dataset.a11yFocusSeen;
        if (lastFocused && document.contains(lastFocused) && lastFocused.focus) lastFocused.focus();
        lastFocused = null;
      }
    });
  });
  const watch = (el) => {
    if (!el || el.dataset.a11yModalWatch) return;
    el.dataset.a11yModalWatch = '1';
    observer.observe(el, { attributes: true, attributeFilter: ['class'] });
  };
  getModals().forEach(watch);
  /* أي سطح بيتضاف للصفحة بعد كده (زي سطح المحادثات) بيتسجّل لوحده */
  new MutationObserver((mutations) => {
    mutations.forEach((m) => {
      m.addedNodes.forEach((node) => {
        if (!node || node.nodeType !== 1) return;
        if (MODAL_IDS.indexOf(node.id) !== -1) watch(node);
        else MODAL_IDS.forEach((id) => watch(node.querySelector('#' + id)));
      });
    });
  }).observe(document.body, { childList: true });
})();

// ── شريط التنقل السفلي (موبايل) ───────────────────────────────
function initTabBar() {
  const bar = document.getElementById('tabBar');
  if (!bar) return;
  const sheet = document.getElementById('moreSheet');
  const go = (tab) => {
    const pill = document.querySelector('.nav-pill[data-tab="' + tab + '"]');
    if (pill) pill.click();
    bar.querySelectorAll('.tabbar-btn[data-goto]').forEach(b => {
      const on = b.dataset.goto === tab;
      b.classList.toggle('active', on);
      if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    });
    if (sheet) sheet.classList.add('hidden');
  };
  bar.addEventListener('click', (e) => {
    const btn = e.target.closest('.tabbar-btn');
    if (!btn) return;
    if (btn.dataset.goto) { go(btn.dataset.goto); return; }
    if (btn.id === 'tabBarMore' && sheet) sheet.classList.toggle('hidden');
  });
  if (sheet) {
    sheet.addEventListener('click', (e) => {
      const item = e.target.closest('[data-goto]');
      if (item) { go(item.dataset.goto); return; }
      if (e.target.closest('#moreSheetAuth')) {
        sheet.classList.add('hidden');
        const a = document.getElementById('authLoggedOutBtn');
        if (a) a.click();
        return;
      }
      if (e.target === sheet) sheet.classList.add('hidden');
    });
  }
  /* بيل الحساب في الهيدر بيفتح نفس قائمة الحساب اللي في «المزيد» بدل ما يبقى
     بيل ساكن مفيهوش أي فعل. زر الخروج جوه البيل لسه بيخرج زي ما هو. */
  /* اسم الحساب بقى زرار حقيقي بيفتح قائمة الحساب، وزر الخروج قاعد جنبه مش جواه.
     قبل كده الشريحة كلها كانت role=button وtabindex=0 وفيها زر الخروج، وده
     تداخل تفاعلي (nested-interactive): قارئ الشاشة بيعلن زرار جوه زرار. */
  const chipName = document.getElementById('authUserName');
  if (chipName && sheet) {
    chipName.addEventListener('click', () => { sheet.classList.remove('hidden'); });
  }
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && sheet) sheet.classList.add('hidden'); });
  document.addEventListener('click', (e) => {
    const pill = e.target.closest && e.target.closest('.nav-pill');
    if (!pill || !pill.dataset.tab) return;
    bar.querySelectorAll('.tabbar-btn[data-goto]').forEach(b => b.classList.toggle('active', b.dataset.goto === pill.dataset.tab));
  }, { passive: true });
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initTabBar);
else initTabBar();

/* هيكل عظمي في مكان الرد بدل السبينر: نفس شكل الإجابة النهائية */
(function () {
  var host = document.getElementById('loadingState');
  if (!host || host.querySelector('.skel')) return;
  var skel = document.createElement('div');
  skel.className = 'skel';
  skel.setAttribute('aria-hidden', 'true');
  skel.innerHTML = '<span></span><span></span><span></span><span></span><span></span>';
  host.insertBefore(skel, host.firstChild);
})();
