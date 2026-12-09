# 🧠 MeetPsychology — Online Psikolojik Destek & İyi Oluş Platformu (Web + Mobil Senkron)

[![MeetPsychology Web CI](https://github.com/osmanuguz/MeetPsychology_Web/actions/workflows/ci.yml/badge.svg)](https://github.com/osmanuguz/MeetPsychology_Web/actions/workflows/ci.yml)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white)
![Firebase](https://img.shields.io/badge/Firebase-Firestore_%26_Auth-FFCA28?logo=firebase&logoColor=black)
![TanStack Query](https://img.shields.io/badge/TanStack_Query-5-FF4154)
![Zustand](https://img.shields.io/badge/Zustand-5-443E38)
![Vitest](https://img.shields.io/badge/Vitest-Tested-6E9F18?logo=vitest&logoColor=white)

> 🌐 **Canlı Site (Vercel):** https://meet-psychology.vercel.app/

**MeetPsychology**, danışanları uzman psikologlarla buluşturan; online randevu, görüntülü görüşme, ruh hali grafiği, şükran günlüğü, güvenlik planı, psikoeğitim rehberleri ve **Web ↔ Flutter Mobil canlı senkronlu İyi Oluş Panosu** sunan kapsamlı bir platformdur.

## ✨ Öne Çıkan Özellikler
- **İyi Oluş Panosu & Günlük Alışkanlık Takibi:** Günlük seri (`🔥 Gün Seri`), tamamlanma yüzdesi, özel hedef ekleme ve `users/{uid}.wellnessBoard` Firestore belgesi üzerinden mobil uygulamayla anlık senkronizasyon.
- **Danışan & Uzman Panelleri:** Randevu yönetimi, uzman başvuru sınavı, akıllı uzman eşleştirici, favori uzmanlar ve görüntülü seans (Jitsi).
- **Modern Frontend Mimarisi:** TypeScript domain modelleri, TanStack Query, Zustand (`persist`), Zod form doğrulama şemaları, global `ErrorBoundary`, `SkeletonCard`, Vitest birim testleri ve GitHub Actions CI.

## 🏗️ Çapraz Platform Senkron Mimarisi

```mermaid
flowchart TB
  Web["MeetPsychology Web (React + TS + Vite)"] <--> FS["Cloud Firestore & Firebase Auth"]
  Mob["MeetPsychology App (Flutter + Dart)"] <--> FS
  Web --> AI["Gemini AI Destek Asistanı"]
  Mob --> AI
```

## 🚀 Kurulum & Çalıştırma

```bash
cd psikoloji-platformu
npm install --legacy-peer-deps
npm run dev          # Geliştirme sunucusu
npm run typecheck    # TypeScript tip kontrolü
npm test             # Vitest birim testleri
npm run build        # Üretim derlemesi
```
