# 🦷 SmileSync – Dental Clinic Management System

**Simplifying Dental Practice Management. One Smile at a Time.**

SmileSync is a modern, cloud-based dental clinic management platform designed to help dental clinics manage their daily operations efficiently. From patient records and appointment scheduling to billing, inventory, and follow-ups, SmileSync brings essential clinic workflows together in one place.

Built to reduce manual work, improve patient management, and help dentists focus more on providing quality dental care.

---

## 🚀 About the Project

Managing a dental clinic involves handling appointments, patient information, payments, follow-ups, inventory, and laboratory work. Managing these operations manually can be time-consuming and inefficient.

**SmileSync solves this problem** by providing an integrated digital workspace where clinic owners and dental professionals can manage their operations from a single platform.

Currently, SmileSync is being used by **5 dental clinics**.

---

## ✨ Key Features

### 👨‍⚕️ Patient Management
- Create and manage patient profiles.
- Maintain patient records and treatment information.
- Access patient history quickly.
- Organize patient information digitally.

### 📅 Appointment Management
- Interactive appointment calendar.
- Schedule, edit, and manage appointments.
- Track daily and upcoming appointments.
- Smart follow-up suggestions.

### 💬 WhatsApp Integration
- Send appointment reminders through WhatsApp.
- Contact patients for follow-ups.
- Share invoices through WhatsApp.

### 💰 Billing & Payments
- Generate patient invoices.
- QR-based invoice sharing.
- Manual billing management.
- Support for partial payments.
- Track payment and revenue information.

### 📊 Dashboard & Analytics
- Overview of clinic activities.
- Appointment statistics.
- Revenue overview.
- Access important clinic information from one dashboard.

### 📦 Inventory Management
- Track clinic inventory and stock.
- Manage product quantities.
- Monitor expiry dates using FEFO.
- Handle restocking and stock write-offs.

### 🧪 Dental Lab Management
- Create and track laboratory orders.
- Manage lab order workflows.
- Track fabrication, trials, and completion status.

### 🌐 Online Appointment Booking
- Online patient appointment booking.
- QR-based access to booking.
- Multiple booking page themes.

### ☁️ Cloud & Accessibility
- Cloud-based data management.
- Firebase-powered backend.
- Progressive Web App (PWA) support.
- Installable on supported devices.

---

## 🛠️ Tech Stack

| Technology | Purpose |
|---|---|
| Next.js | Full-stack application framework |
| React | User interface |
| TypeScript | Type safety |
| Tailwind CSS | Styling and responsive UI |
| Firebase Authentication | User authentication |
| Cloud Firestore | Database |
| Firebase Storage | File storage |
| Vercel | Application deployment |
| Git & GitHub | Version control |

---

## 🏗️ Architecture Overview

```text
                 SmileSync
                     |
          Next.js + React + TypeScript
                     |
          -------------------------
          |           |           |
       Patient    Appointment   Dashboard
       Module       Module       Module
          |           |           |
          -------------------------
                     |
              Firebase Backend
                     |
          -------------------------
          |           |           |
       clerk    Firestore        cludeflare
         Auth        DB            d1 severless storage 
                     |
              Vercel Deployment
```

---

## ⚙️ Getting Started

Follow these instructions to run SmileSync locally.

### Prerequisites

- Node.js
- npm
- Git
- Firebase project

### 1. Clone the repository

```bash
git clone YOUR_REPOSITORY_URL
```

### 2. Navigate to the project directory

```bash
cd smilesync
```

### 3. Install dependencies

```bash
npm install
```

### 4. Configure environment variables

Create a `.env.local` file in the root directory and add your Firebase configuration.

```env
NEXT_PUBLIC_FIREBASE_API_KEY=
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=
NEXT_PUBLIC_FIREBASE_PROJECT_ID=
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=
NEXT_PUBLIC_FIREBASE_APP_ID=
```

Use your actual environment variable names from the project configuration. Never commit private credentials or service account keys.

### 5. Start the development server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## 🎯 Project Goals

- Digitize dental clinic operations.
- Reduce administrative workload.
- Improve patient appointment management.
- Simplify billing and payment tracking.
- Help clinics maintain organized patient records.
- Provide an affordable and accessible clinic management solution.

---

## 👨‍💻 Developer

**Founder & Developer:** Sudhanshu Kumar

Designed and developed independently, using modern full-stack technologies and AI-assisted development workflows.

---

## 📌 Project Status

SmileSync is actively developed and used by 5 dental clinics.

New features, improvements, and optimizations are continuously being developed.

---

## 📄 License

All rights reserved. Contact the project owner for permission to use, modify, or distribute this software.
