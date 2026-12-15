# URBANTIQ 🏙️
### AI-Powered City Maintenance Intelligence Platform

**Turning civic complaints into intelligent infrastructure decisions.**

UrbanTIQ is an AI-powered civic intelligence platform designed to help cities identify, understand, prioritize, and manage infrastructure problems more efficiently.

Instead of functioning as just another complaint-reporting portal, UrbanTIQ aims to act as a **City Intelligence Layer** that transforms citizen reports into actionable insights and data-driven maintenance decisions.

---

## 🚨 The Problem

Cities face recurring infrastructure challenges:

- Potholes and damaged roads.
- Overflowing garbage and poor waste management.
- Broken streetlights.
- Water leakage and drainage problems.
- Limited maintenance budgets and workforce.

Traditional complaint systems primarily focus on collecting and tracking complaints. However, city administrators also need to understand which problems are most urgent, where issues are recurring, and how limited resources should be allocated.

**UrbanTIQ addresses this gap by connecting civic reporting with AI-powered analysis and resource optimization.**

## 💡 Our Solution

UrbanTIQ introduces an intelligent workflow that converts individual civic complaints into city-level maintenance insights.

### Core Capabilities

| Feature | Description |
|---|---|
| Smart Issue Reporting | Citizens can report infrastructure problems with descriptions, images, and location details. |
| AI Image Analysis | AI-assisted identification and classification of reported civic issues. |
| Severity Assessment | Helps estimate issue urgency using factors such as safety and severity. |
| Duplicate Detection | Identifies potentially repeated reports about the same issue. |
| Interactive City Map | Visualizes reported issues and their geographic distribution. |
| Admin Dashboard | Provides administrators with an overview of complaints, issue categories, and status. |
| Resource Optimization | Recommends how available maintenance teams, budgets, and working hours can be allocated. |
| Data-Driven Insights | Helps identify recurring problems and infrastructure hotspots. |

## 🧠 What Makes UrbanTIQ Different?

Most civic platforms focus on complaint registration and tracking.

UrbanTIQ focuses on the decision-making process that follows.

### AI City Brain

The proposed AI City Brain connects three important stages:

1. **Understand:** Analyze reported problems using AI-assisted image and text analysis.
2. **Prioritize:** Identify high-impact issues using severity, safety, recurrence, and other relevant factors.
3. **Optimize:** Recommend how limited maintenance resources can be distributed across competing infrastructure needs.

The resource allocation engine is designed to use deterministic optimization rather than relying on an LLM to invent numerical decisions.

## ⚙️ How It Works

```text
Citizen Reports an Issue
          |
          v
Image + Description + Location
          |
          v
AI-Assisted Issue Analysis
          |
          v
Classification & Severity Assessment
          |
          v
Duplicate Detection & Issue Grouping
          |
          v
       City Dashboard
          |
          v
Resource Allocation Optimizer
          |
          v
Recommended Maintenance Priorities
          |
          v
Administrator Review & Action
```

## 🛠️ Technology Stack

### Frontend
- React
- TypeScript
- Vite
- Tailwind CSS
- Leaflet
- OpenStreetMap
- Recharts

### Backend
- Python
- FastAPI
- SQLAlchemy 2.0
- Pydantic
- Alembic

### Database & Authentication
- Neon PostgreSQL
- JWT Authentication
- Argon2 Password Hashing

### AI & Optimization
- Google Gemini API
- Python-based analysis services
- OR-Tools / constraint-based optimization

### Deployment
- Vercel — Frontend
- Render — Backend
- Neon — PostgreSQL Database

## 🏗️ Project Architecture

```text
CivicOS/
│
├── backend/
│   ├── app/
│   │   ├── db/
│   │   │   ├── models.py
│   │   │   └── session.py
│   │   │
│   │   ├── routers/
│   │   │   ├── auth.py
│   │   │   ├── users.py
│   │   │   └── complaints.py
│   │   │
│   │   ├── config.py
│   │   ├── crud.py
│   │   ├── schemas.py
│   │   ├── security.py
│   │   ├── gemini.py
│   │   ├── optimizer.py
│   │   └── main.py
│   │
│   ├── alembic/
│   ├── requirements.txt
│   └── .env.example
│
├── frontend/
│   ├── src/
│   ├── public/
│   ├── package.json
│   └── ...
│
├── .gitignore
└── README.md
```

*The directory structure may evolve as development progresses.*

## 🚀 Getting Started

### Prerequisites

Install the following before starting:

- Python 3.10+
- Node.js and npm
- Git
- A Neon PostgreSQL database
- A Google Gemini API key

### 1. Clone the Repository

```bash
git clone https://github.com/Akshatbhati31/CivicOS.git
cd CivicOS
```

### 2. Backend Setup

Navigate to the backend:

```bash
cd backend
```

Create a virtual environment:

```bash
python -m venv .venv
```

Activate it on Windows:

```powershell
.venv\Scripts\Activate.ps1
```

Install dependencies:

```bash
pip install -r requirements.txt
```

Create your local `.env` file using `.env.example` as a reference.

Configure the required environment variables:

```env
DATABASE_URL=your_neon_database_url

JWT_SECRET_KEY=your_secure_secret
JWT_ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=30

GEMINI_API_KEY=your_gemini_api_key

CORS_ORIGINS=http://localhost:5173
```

Run database migrations:

```bash
alembic upgrade head
```

Start the backend:

```bash
uvicorn app.main:app --reload
```

Backend API:

`http://localhost:8000`

Interactive API documentation:

`http://localhost:8000/docs`

### 3. Frontend Setup

Open another terminal:

```bash
cd frontend
```

Install dependencies:

```bash
npm install
```

Create a frontend `.env` file:

```env
VITE_API_URL=http://localhost:8000
```

Start the development server:

```bash
npm run dev
```

Frontend:

`http://localhost:5173`

## 🔐 Security

CivicOS follows basic security practices:

- JWT-based authentication.
- Argon2 password hashing.
- Environment-based secret management.
- Role-based access control.
- Database-backed persistence.
- CORS configuration.

**Never commit `.env` files, API keys, database credentials, or JWT secrets to GitHub.**

## 🗺️ Future Scope

Potential areas of expansion include:

- Predictive maintenance using historical civic data.
- More advanced geographic hotspot analysis.
- Improved duplicate complaint clustering.
- Integration with municipal systems and open government datasets.
- Maintenance team scheduling and route optimization.
- Multilingual and voice-based civic reporting.
- Real-time monitoring and analytics.

## ⚠️ Current Prototype Disclaimer

UrbanTIQ is a developing prototype. AI-assisted analysis and resource allocation recommendations are intended to support administrative decision-making.

Demonstration data and simulated recommendations should not be interpreted as official municipal records, confirmed repair schedules, or guaranteed government action.

## 👥 Team

**Project:** CivicOS

**Repository:** [Akshatbhati31/CivicOS](https://github.com/Akshatbhati31/CivicOS)

---

## 🌍 Vision

We envision cities where infrastructure problems are not just reported but intelligently understood, prioritized, and addressed.

**CivicOS — From Civic Complaints to City Intelligence.**
