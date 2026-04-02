# Time Tracker - Punch In/Out System

## Architecture

```
time-tracker/
├── backend/              # Node + Express + MongoDB (TypeScript)
│   ├── src/
│   │   ├── server.ts            # Entry point
│   │   ├── models/
│   │   │   ├── user.model.ts
│   │   │   ├── session.model.ts
│   │   │   └── edit-request.model.ts
│   │   ├── routes/
│   │   │   ├── auth.routes.ts
│   │   │   ├── session.routes.ts
│   │   │   └── edit-request.routes.ts
│   │   ├── middleware/
│   │   │   ├── auth.middleware.ts
│   │   │   ├── error.middleware.ts
│   │   │   └── validation.middleware.ts
│   │   └── utils/
│   │       └── timezone.ts
│   ├── package.json
│   └── tsconfig.json
│
└── frontend/             # Angular 18 (Standalone Components, TypeScript)
    └── src/
        ├── app/
        │   ├── app.component.ts
        │   ├── app.config.ts
        │   ├── app.routes.ts
        │   ├── core/
        │   │   ├── models/interfaces.ts
        │   │   ├── services/
        │   │   │   ├── auth.service.ts
        │   │   │   ├── session.service.ts
        │   │   │   └── edit-request.service.ts
        │   │   ├── interceptors/auth.interceptor.ts
        │   │   └── guards/auth.guard.ts
        │   ├── shared/
        │   │   └── pipes/
        │   │       ├── duration.pipe.ts
        │   │       └── ist-time.pipe.ts
        │   └── features/
        │       ├── auth/
        │       │   ├── login/login.component.ts
        │       │   └── register/register.component.ts
        │       ├── dashboard/dashboard.component.ts
        │       ├── sessions/sessions.component.ts
        │       └── edit-requests/edit-requests.component.ts
        └── environments/
```

---

## MongoDB Schemas

### User
| Field      | Type     | Notes                          |
|-----------|----------|--------------------------------|
| email     | String   | unique, lowercase, required    |
| password  | String   | hashed (bcrypt-12), min 8 char |
| name      | String   | required                       |
| role      | String   | enum: user, admin              |
| timestamps| auto     | createdAt, updatedAt           |

### Session
| Field      | Type     | Notes                                     |
|-----------|----------|-------------------------------------------|
| userId    | ObjectId | ref: User, indexed                        |
| punchIn   | Date     | UTC (display as IST)                      |
| punchOut  | Date     | null when open                            |
| duration  | Number   | seconds, null when open                   |
| status    | String   | enum: open, closed                        |
| istDate   | String   | YYYY-MM-DD in IST, for grouping           |
| timestamps| auto     |                                           |

**Indexes:**
- `{ userId, istDate }` — compound for date queries
- `{ userId, status }` — unique partial on `status: 'open'` → prevents multiple open sessions

### EditRequest
| Field             | Type     | Notes                            |
|------------------|----------|----------------------------------|
| sessionId        | ObjectId | ref: Session                     |
| userId           | ObjectId | ref: User                        |
| requestedPunchIn | Date     | nullable                         |
| requestedPunchOut| Date     | nullable                         |
| reason           | String   | required, max 500                |
| status           | String   | enum: pending, approved, rejected|
| reviewedBy       | ObjectId | ref: User (admin)                |
| reviewedAt       | Date     | nullable                         |
| reviewNote       | String   | nullable                         |
| timestamps       | auto     |                                  |

---

## API Contract

### Auth
| Method | Route               | Body                              | Response                  |
|--------|--------------------|------------------------------------|---------------------------|
| POST   | /api/auth/register | `{ name, email, password }`       | `{ token, user }`         |
| POST   | /api/auth/login    | `{ email, password }`             | `{ token, user }`         |
| GET    | /api/auth/me       | —                                  | `{ user }`                |

### Sessions
| Method | Route                        | Query / Body         | Response                          |
|--------|------------------------------|----------------------|-----------------------------------|
| POST   | /api/sessions/punch-in       | —                    | `{ session }`                     |
| POST   | /api/sessions/punch-out      | —                    | `{ session }`                     |
| GET    | /api/sessions/active         | —                    | `{ session \| null }`             |
| GET    | /api/sessions                | `?date=&page=&limit=`| `{ sessions, pagination }`        |
| GET    | /api/sessions/daily-totals   | `?startDate=&endDate=`| `{ dailyTotals[] }`             |

### Edit Requests
| Method | Route                            | Body / Query                    | Response              |
|--------|----------------------------------|---------------------------------|-----------------------|
| POST   | /api/edit-requests               | `{ sessionId, requestedPunchIn?, requestedPunchOut?, reason }` | `{ editRequest }` |
| GET    | /api/edit-requests               | `?page=&limit=&status=`        | `{ editRequests, pagination }` |
| PATCH  | /api/edit-requests/:id/review    | `{ status: approved\|rejected, reviewNote? }` | `{ editRequest }` |

All session-related routes require `Authorization: Bearer <token>`.

---

## Angular Component Structure

| Component            | Purpose                                          |
|---------------------|--------------------------------------------------|
| `AppComponent`       | Shell: nav bar, router outlet                    |
| `LoginComponent`     | Email/password login form                        |
| `RegisterComponent`  | Registration form                                |
| `DashboardComponent` | Real-time IST clock, active session timer, punch toggle, today's sessions, weekly totals |
| `SessionsComponent`  | Paginated sessions table with date filter, day summary |
| `EditRequestsComponent` | Create edit request, view list, admin approve/reject |

---

## Key Edge Cases Handled

1. **No overlapping open sessions** — Unique partial index on `{ userId, status: 'open' }` + app-level check before insert
2. **Race condition on punch-in** — MongoDB duplicate key error (11000) caught as fallback
3. **IST boundary** — All date grouping uses pre-computed `istDate` string field (IST midnight boundaries)
4. **Midnight-crossing sessions** — Session's `istDate` is set at punch-in time; it belongs to the day it started
5. **Token expiry** — HTTP interceptor catches 401 and redirects to login
6. **Multiple pending edits** — Only one pending edit request allowed per session
7. **Admin-only review** — `requireAdmin` middleware on review endpoint
8. **Duration recompute on approval** — When edit is approved, session duration is recalculated
9. **Input validation** — Email format, password length, required fields validated server-side
10. **Rate limiting** — 100 requests per 15 minutes on all API endpoints

---

## Getting Started

### Backend
```bash
cd backend
cp .env.example .env   # Edit JWT_SECRET!
npm install
npm run dev
```

### Frontend
```bash
cd frontend
npm install
ng serve
```

Requires MongoDB running locally on port 27017 (or update `MONGODB_URI` in `.env`).
