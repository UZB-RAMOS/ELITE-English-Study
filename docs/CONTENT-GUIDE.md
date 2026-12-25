# Ustozlar uchun qo‘llanma: dars, so‘z va audio qo‘shish

Hammasi **Admin panelda** qilinadi (`/admin`, menyuda **Tizim → Sayt mazmuni**; ustoz yoki administrator bo‘lib kiring). Har bir o‘zgarish «Amallar tarixi»ga yoziladi.

Demo ma’lumotlarning hammasi **namuna** (SAMPLE): ularni o‘z materialingiz bilan almashtiring.

## Matnlar uch tilda

Sarlavha va matnlarning o‘zbekcha, ruscha va inglizcha maydoni bor. Bir maydonga ikki tilni aralashtirmang. Ingliz tilidagi o‘quv matni (qoida misollari, audio matni, savol) inglizcha maydonga yoziladi.

O‘zbekcha yozuvda faqat ʻ (oʻ, gʻ) va ʼ (tutuq belgisi) ishlatiladi. Klaviaturadagi `'` belgisini ham yozsangiz bo‘ladi, sayt solishtirishda ularni bir xil deb biladi.

## Yangi dars

1. **Sayt mazmuni → Kurslar**: kurs bor-yo‘qligini tekshiring (KIDS yoki GENERAL, daraja, muqova kaliti).
2. **Sayt mazmuni → Modullar**: modul qo‘shing, tartib raqamini bering.
3. **Sayt mazmuni → Darslar**: darsni modulga biriktiring, tartib raqami va blok raqamini bering.
4. **Sayt mazmuni → Dars boʻlaklari**: darsning qismlarini tartib bilan qo‘shing:
   - `THEORY` — nazariya matni;
   - `MATERIALS` — qo‘shimcha material;
   - `AUDIO` — audio fayl va **albatta** uning matni (transkript);
   - `SPEAKING`, `WRITING`, `PROJECT`, `UPLOAD` — topshiriqlar.
5. **Sayt mazmuni → Testlar** va **Test savollari**: test va savollar. Savol turlari: bitta javob (`SINGLE`), bir nechta javob (`MULTIPLE`), qisqa yozma javob (`SHORT`), so‘zlardan gap tuzish (`ORDER`). O‘tish chegarasi 60%.
6. **Sayt mazmuni → Vazifalar**: uy vazifasi va muddati.

Test o‘quvchi nazariya, material va audio qismlarining yarmini ko‘rgandan keyin ochiladi. Bo‘sh qism darsda ko‘rinmaydi, shuning uchun “topilmadi” degan bo‘sh bo‘limlar chiqmaydi.

## So‘zlar

1. **Sayt mazmuni → Soʻz toʻplamlari**: to‘plam (masalan, “A1: Oila”), daraja va yo‘nalish.
2. **Sayt mazmuni → Soʻzlar**: so‘z, IPA talaffuzi (masalan `/ˈfæm.əl.i/`), so‘z turkumi, o‘zbekcha va ruscha ma’nosi, inglizcha misol gap, audio.

Ko‘p so‘zni birdaniga **CSV fayl** bilan qo‘shish mumkin: jadval sahifasidagi “Import” tugmasi. Avval sinov o‘tkaziladi va har bir qatordagi xato ko‘rsatiladi; hech narsa yozilmaydi. Xato bo‘lmasa, keyin haqiqiy yuklash bosiladi. Xuddi shunday import test savollari, daraja testi, Battle savollari va tez yozish matnlarida ham bor.

O‘quvchiga har kuni ko‘pi bilan 30 ta kartochka chiqadi; so‘z 1, 2, 4, 8, 16 kundan keyin qaytadi.

## Audio

- Audio maydonida **“Fayl tanlash”** tugmasi bor: faylni yuklang, kalit o‘zi yoziladi. Ko‘pi bilan 10 MB.
- Har bir audio uchun matnini (transkript) yozing: eshitmaydigan yoki quloqchinsiz o‘quvchi ham darsni o‘tsin.
- Hozirgi audiolar Windows ovozida yozilgan namuna. Haqiqiy diktor yozuvini xuddi shu fayl nomi bilan `apps/web/public/audio/` ga qo‘ysangiz, almashadi (ro‘yxati: [ASSETS.md](ASSETS.md)).

## Mashqlar

- **Sayt mazmuni → Mashqlar**: to‘qqizta bo‘limning hamma mashqi shu yerda. Mashq turi (`kind`) uning qaysi bo‘limda chiqishini belgilaydi: tinglash mashqi faqat “Tinglash”da, gapirish mashqi faqat “Gapirish”da ko‘rinadi. Yozish uchun so‘z chegarasini bering.
- Hamma bo‘lim ochiq. O‘quvchi har bir mashq uchun bir marta COIN oladi: savolli mashqda kamida 60% to‘g‘ri javob bo‘lsa, ovoz yoki matnda esa yuborilgan zahoti.
- O‘quvchi ovozini yuborgach, uni **Oʻqitish → Ishlarni tekshirish** bo‘limida eshitasiz. Demo baho “demo” deb belgilangan; siz qo‘ygan baho doim ustun.
- Yozma ishga qator-qator izoh qoldirasiz. Sun’iy intellekt maslahati faqat yordam, bahoni siz qo‘yasiz.

## Kurs muqovasi va rasmlar

Rasm almashtirish uchun kod kerak emas: rasmni xuddi o‘sha nom va o‘lcham bilan `apps/web/public/` ichidagi papkaga qo‘ying ([ASSETS.md](ASSETS.md)). Faqat maktabga tegishli rasmlar: mashhur multfilm qahramonlari, brendlar va real odamlar suratlari ishlatilmaydi.

## Bir maktabdan boshqasiga

**Tizim → Kurs fayllari**: kurslarni bitta fayl qilib yuklab olish va boshqa joyga kiritish. Avval sinov rejimi, keyin haqiqiy kiritish; ikkinchi marta kiritish hech narsani ko‘paytirmaydi.

### Kurs faylining tuzilishi

Fayl — JSON, sxemasi `packages/shared/src/content.ts` da. Eng oson yo‘l: bor kursni **Kurs fayllari** sahifasidan yuklab oling va namuna sifatida o‘zgartiring.

```json
{
  "version": 1,
  "courses": [
    {
      "slug": "everyday-english-a1",
      "track": "GENERAL",
      "level": "A1",
      "cover": "a1",
      "titleUz": "…",
      "titleRu": "…",
      "titleEn": "…",
      "descriptionUz": "…",
      "descriptionRu": "…",
      "descriptionEn": "…",
      "modules": [
        {
          "order": 1,
          "giftCoin": 5,
          "titleUz": "…",
          "titleRu": "…",
          "titleEn": "…",
          "lessons": [
            {
              "order": 1,
              "block": 1,
              "titleUz": "…",
              "titleRu": "…",
              "titleEn": "…",
              "elements": [{ "order": 1, "type": "THEORY", "titleUz": "…", "titleRu": "…", "titleEn": "…", "bodyEn": "…", "audioKey": null, "transcript": "" }],
              "quiz": {
                "secondsLimit": null,
                "maxAttempts": null,
                "passPercent": null,
                "questions": [{ "order": 1, "type": "SINGLE", "prompt": "I ___ a student.", "options": ["am", "is", "are"], "answers": ["0"] }]
              },
              "assignments": []
            }
          ]
        }
      ]
    }
  ],
  "decks": [
    {
      "slug": "family-a1",
      "track": "GENERAL",
      "level": "A1",
      "titleUz": "…",
      "titleRu": "…",
      "titleEn": "…",
      "words": [
        {
          "order": 1,
          "lemma": "family",
          "ipa": "ˈfæm.əl.i",
          "partOfSpeech": "noun",
          "meaningUz": "oila",
          "meaningRu": "семья",
          "example": "My family is big.",
          "audioKey": null,
          "level": "A1"
        }
      ]
    }
  ]
}
```

- `answers` — to‘g‘ri variantning tartib raqami, 0 dan boshlab (`"0"` = birinchi variant). `SHORT` savolda esa qabul qilinadigan javoblar matni.
- `ORDER` savolda `options` — aralashtirilgan so‘zlar (ko‘pi bilan 8 ta), `answers` — to‘g‘ri gaplar. Har bir gapda berilgan so‘zlarning hammasi bir martadan ishlatilishi shart, aks holda fayl qabul qilinmaydi. Bosh harf va tinish belgisi baholanmaydi.
- Kurs `slug` bo‘yicha topiladi: shu nomli kurs bo‘lsa, yangilanadi, aks holda yangisi qo‘shiladi.
- Bir darsda ko‘pi bilan 30 bo‘lak va 60 savol, bir to‘plamda 500 so‘z. Bir xil tartib raqami yoki takror so‘z bo‘lsa, xato qaysi joyda ekani bilan ko‘rsatiladi.

## Yangi hisob: login va parol berish

Hisobni **administrator** yoki **rahbar** ochadi, ustoz ocholmaydi.

1. **Admin panel → Yangi hisob** tugmasini bosing (menyuda: **Maktab → Foydalanuvchilar**). Oʻquvchi va ota-onani **Administrator oynasida** ham ochsa boʻladi.
2. **Kim uchun** ekanini tanlang: oʻquvchi, ota-ona, ustoz, administrator. Filial administratori faqat oʻz filialiga oʻquvchi, ota-ona va ustoz qoʻsha oladi.
3. Familiya va ismni yozing. Login va parol tayyor turadi; oʻzingiznikini yozsangiz ham boʻladi (parol kamida 8 ta belgi).
4. Ota-onaga farzandining loginini yozing: shunda u farzandining natijalarini darrov koʻradi.
5. **Hisob ochish** ni bosing, chiqqan login va parolni **Nusxalash** bilan olib, egasiga bering. Parol faqat bir marta koʻrsatiladi.

Odam birinchi marta kirganda sayt undan parolni almashtirishni soʻraydi.

Parol unutilsa yoki login oʻzgarsa: **Foydalanuvchilar → Tahrirlash → Login va parolni yangilash**. Eski parol oʻsha zahoti ishlamay qoladi.

Koʻp odamni birdaniga qoʻshish uchun **Roʻyxat bilan qoʻshish** bor: har qatorda login, familiya, ism va guruh kodi.
