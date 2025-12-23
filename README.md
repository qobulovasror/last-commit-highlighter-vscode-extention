# Last Commit Highlighter

📌 **Oxirgi commitda o'zgartirilgan qatorlarni gutter da rangli qilib ko'rsatuvchi VS Code extension**

![Version](https://img.shields.io/badge/version-0.0.1-blue)
![VS Code](https://img.shields.io/badge/VS%20Code-^1.106.0-purple)

## 🎯 Bu nima?

**Last Commit Highlighter** - bu VS Code extension bo'lib, u sizning oxirgi git commitingizda qaysi qatorlar o'zgartirilganligini vizual tarzda ko'rsatadi.

### GitLens dan farqi:
| Xususiyat | GitLens | Last Commit Highlighter |
|-----------|---------|------------------------|
| Ko'rsatadigan narsasi | Commit qilinmagan o'zgarishlar | Oxirgi commitdagi o'zgarishlar |
| Maqsad | Hozirgi tahrir holati | Oxirgi commit tarixi |

## ✨ Xususiyatlar

- 🟢 **Qo'shilgan qatorlar** - yashil rang bilan belgilanadi
- 🟡 **O'zgartirilgan qatorlar** - sariq rang bilan belgilanadi  
- 🔴 **O'chirilgan qatorlar** - qizil indikator bilan ko'rsatiladi
- 📊 **Overview ruler** - scroll barda o'zgarishlar ko'rsatiladi
- ⚡ **Performance optimized** - debouncing va caching
- 🔄 **Auto-refresh** - yangi commit qilinganda avtomatik yangilanadi
- 🎨 **Ranglarni sozlash** - barcha ranglarni o'zgartirish mumkin

## 🖼️ Ekran ko'rinishi

```
  1  │ const greeting = "Hello";
  2  │▌ const name = "World";           <- Oxirgi commitda qo'shilgan (yashil)
  3  │▌ const message = `${greeting}`;  <- Oxirgi commitda o'zgartirilgan (sariq)
  4  │◀                                 <- Oxirgi commitda qator o'chirilgan (qizil)
  5  │ console.log(message);
```

## 📦 O'rnatish

1. VS Code'da `Extensions` (Ctrl+Shift+X) ni oching
2. "Last Commit Highlighter" ni qidiring
3. `Install` tugmasini bosing

Yoki `.vsix` fayldan:
```bash
code --install-extension last-commit-highlighter-0.0.1.vsix
```

## ⚙️ Sozlamalar

Extension sozlamalarini `Settings` (Ctrl+,) dan topishingiz mumkin:

| Sozlama | Tavsif | Standart qiymat |
|---------|--------|-----------------|
| `lastCommitHighlighter.enabled` | Extension yoqish/o'chirish | `true` |
| `lastCommitHighlighter.addedLineColor` | Qo'shilgan qator rangi | `rgba(40, 167, 69, 0.4)` |
| `lastCommitHighlighter.modifiedLineColor` | O'zgartirilgan qator rangi | `rgba(255, 193, 7, 0.4)` |
| `lastCommitHighlighter.deletedLineColor` | O'chirilgan qator indikatori | `rgba(220, 53, 69, 0.6)` |
| `lastCommitHighlighter.gutterIconColorAdded` | Gutter ikonka rangi (qo'shilgan) | `#28a745` |
| `lastCommitHighlighter.gutterIconColorModified` | Gutter ikonka rangi (o'zgartirilgan) | `#ffc107` |
| `lastCommitHighlighter.gutterIconColorDeleted` | Gutter ikonka rangi (o'chirilgan) | `#dc3545` |
| `lastCommitHighlighter.showInOverviewRuler` | Scroll barda ko'rsatish | `true` |
| `lastCommitHighlighter.debounceDelay` | Debounce vaqti (ms) | `300` |

### Rang misollar:

```json
{
  "lastCommitHighlighter.addedLineColor": "rgba(0, 255, 128, 0.3)",
  "lastCommitHighlighter.modifiedLineColor": "rgba(255, 165, 0, 0.4)",
  "lastCommitHighlighter.gutterIconColorAdded": "#00ff80"
}
```

## 🎮 Buyruqlar

| Buyruq | Tavsif |
|--------|--------|
| `Last Commit Highlighter: Toggle Highlighting` | Extension yoqish/o'chirish |
| `Last Commit Highlighter: Refresh` | Barcha dekoratsiyalarni yangilash |

## 📊 Status Bar

Status barda `LCH` indikatori ko'rinadi:
- `$(git-commit) LCH` - Extension yoqilgan
- `$(git-commit) LCH (OFF)` - Extension o'chirilgan
- `$(git-commit) LCH (no commits)` - Repoda hali commit yo'q

Indikatorni bosib extension ni tez yoqish/o'chirish mumkin.

## 🔧 Edge Case'lar

### 1. Commit yo'q
Agar repoda hali birorta ham commit bo'lmasa, extension status barda "no commits" deb ko'rsatadi va hech qanday dekoratsiya qilmaydi.

### 2. Uncommitted o'zgarishlar
Agar faylda commit qilinmagan o'zgarishlar bo'lsa, oxirgi commit belgilari **xiraroq** (dimmed) ko'rinadi. Bu sizga hozirgi tahrir holati va oxirgi commit orasidagi farqni tushunishga yordam beradi.

### 3. Fayl oxirgi commitda o'zgartirilmagan
Agar joriy fayl oxirgi commitda o'zgartirilmagan bo'lsa, hech qanday belgi ko'rsatilmaydi.

### 4. Git reposi emas
Agar fayl git reposida bo'lmasa, extension hech narsa qilmaydi.

## 🚀 Performance

Extension performance uchun quyidagi optimizatsiyalar qilingan:

1. **Debouncing** - Har bir tugma bosishda emas, faqat yozish tugagandan keyin yangilanadi
2. **Caching** - Git buyruqlari natijasi 10 soniya cache qilinadi
3. **Lazy loading** - Faqat ko'rinadigan fayllar uchun dekoratsiya qilinadi
4. **File watcher** - `.git/HEAD` o'zgarganda avtomatik yangilanadi

## 🐛 Xatolar va takliflar

Agar xato topsangiz yoki taklifingiz bo'lsa, GitHub Issues orqali xabar bering.

## 📄 Litsenziya

MIT License

## 🙏 Rahmat

Bu loyihani yaratishda VS Code Extension API dokumentatsiyasidan foydalanildi.

---

**Enjoy coding!** 🎉
