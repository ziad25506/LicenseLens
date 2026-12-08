# تجهيز LicenseLens للنشر على GitHub

## 1) انسخ الملفات

فك ضغط الحزمة وانسخ الملفات التالية إلى المجلد الرئيسي للمشروع:
- README.md
- .gitignore
- requirements.txt

لا تستبدل ملفات المشروع الحالية مثل app.py أو LicenseLens.owl.

## 2) تأكد من مكانك

افتح PowerShell داخل:
C:\Users\PC\Pictures\projects\LicenseLens

ثم نفّذ:

```powershell
Get-ChildItem
```

يجب أن ترى app.py ومجلد ontology ومجلد templates ومجلد static.

## 3) تأكد أن قاعدة البيانات لن تُرفع

```powershell
Test-Path .gitignore
Test-Path .venv
Test-Path reports.db
```

وجود .venv وreports.db محليًا طبيعي. ملف .gitignore يمنع Git من إضافتهما.

## 4) ثبّت المتطلبات من الملف (اختياري للتحقق)

مع تفعيل البيئة الافتراضية:

```powershell
pip install -r requirements.txt
```

بعد ذلك اختبر:

```powershell
python app.py
```

وفي نافذة PowerShell ثانية:

```powershell
Invoke-RestMethod http://127.0.0.1:5000/api/health
Invoke-RestMethod http://127.0.0.1:5000/api/reports
```

## 5) قبل أول git add

افحص الملفات التي سيضيفها Git:

```powershell
git status --short
```

إذا ظهر `.venv` أو `reports.db` ضمن الملفات التي سيتم تتبعها، توقف ولا تكمل؛ أرسل صورة نتيجة الأمر أولًا.

## 6) أنشئ Repository

على GitHub:
1. اضغط New repository.
2. الاسم المقترح: LicenseLens
3. الوصف: Ontology-Based Software License and Dependency Analyzer
4. اختر Public إذا كان الفريق موافقًا على نشر الكود والـ ontology.
5. لا تضف README أو .gitignore من GitHub لأنهما موجودان محليًا.
6. أنشئ Repository وانسخ رابط HTTPS.

لا ترسل كلمة مرور GitHub أو Personal Access Token في المحادثة.
