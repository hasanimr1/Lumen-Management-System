# Lumen Scholars Academy — Management Portal

A clean, breathable academy management web application for **Lumen Scholars Academy** (Lalkurti, Rawalpindi), designed for evening coaching batches (3:00 PM – 8:00 PM, Classes 1–12, small batches capped at 15–20 students).

## Project Structure

- `backend/` — Node.js + Express REST API backed by `src/store/inMemoryDb.js` and `src/data/db.json` persistence.
- `frontend/` — React + Vite + Tailwind CSS + Lucide React application.
- `server.ts` — Root full-stack runner serving both `/api/*` and the Vite frontend on port `3000`.

---

## Running Locally (Separate Backend & Frontend)

### 1. Start the Backend API (`http://localhost:5000`)

```bash
cd backend
npm install
npm start
```

### 2. Start the Frontend App (`http://localhost:5173`)

Open a second terminal:

```bash
cd frontend
npm install
npm run dev
```

Vite is configured to proxy `/api` requests automatically to `http://localhost:5000`.

---

## Running Unified Full-Stack Server (`http://localhost:3000`)

From the project root:

```bash
npm install
npm run dev
```

## Demo Login Accounts

- **Admin (Principal Huma Sultan):** `huma.sultan@lumenscholars.pk` — Full access to all modules (Demos, Students, Teachers, Batches & Schedules, Daily Attendance, Fees & Discounts, Weekly Tests & Report Cards).
- **Teacher (Sir Tariq Mahmood):** `tariq.mahmood@lumenscholars.pk` — Mobile-friendly faculty view (Dashboard, Schedules, Daily Attendance, Weekly Tests & Report Cards).

## Tests

```bash
npm test
```
