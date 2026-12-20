# AttendSafe – Student Attendance Management System

<p align="center">
  <img src="screenshots/dashboard.png" alt="AttendSafe Dashboard" width="850">
</p>

<p align="center">
  A smart, cloud-based student attendance management platform.
</p>

<p align="center">
  <a href="https://adityapathak-19.github.io/AttendSafe/">Live Demo</a> •
  <a href="https://github.com/adityapathak-19/AttendSafe">GitHub Repository</a>
</p>

---

## About the Project

**AttendSafe** is a web-based student attendance management system developed to simplify attendance tracking and help students monitor their academic attendance.

It provides a centralised dashboard where students can manage multiple subjects, record daily attendance, view attendance statistics and analyse their attendance patterns.

The application uses Supabase for authentication and cloud database services, allowing students to access their attendance information through their registered accounts.

## Features

### Student Account Management
- Student registration and login.
- Supabase-based authentication.
- Password reset functionality.
- Student profile information.
- User-specific cloud data.

### Attendance Management
- Add and manage multiple subjects.
- Manual attendance entry.
- Daily attendance tracking.
- Mark attendance as Present or Absent.
- Subject-wise attendance calculations.
- Configurable required attendance percentage.

### Dashboard and Analytics
- Overall attendance percentage.
- Total classes and attended classes.
- Subject-wise attendance overview.
- Smart attendance insights.
- Monthly attendance calendar.
- Attendance analytics and recent activity.

### Additional Features
- CSV attendance export.
- PDF attendance export.
- Browser notifications.
- Responsive dashboard interface.
- Cloud data synchronisation.

## Application Screenshots

### 1. Student Dashboard

![AttendSafe Dashboard](screenshots/dashboard.png)

### 2. Attendance Management

![AttendSafe Attendance Management](screenshots/attendance.png)

### 3. Analytics and Calendar

![AttendSafe Analytics](screenshots/analytics.png)

## Technology Stack

| Technology | Purpose |
|---|---|
| HTML5 | Webpage structure |
| CSS3 | Styling and responsive interface |
| JavaScript | Application functionality |
| Supabase | Authentication and cloud database |
| Git | Version control |
| GitHub | Source code management |
| GitHub Pages | Website deployment |

## Project Architecture

AttendSafe follows a frontend-and-cloud architecture.

1. **Frontend:** HTML, CSS and JavaScript provide the user interface.
2. **Authentication:** Supabase Auth handles student account authentication.
3. **Database:** Supabase stores student profiles, subjects and attendance records.
4. **Data Security:** Row Level Security (RLS) policies help ensure users can access only authorised records.
5. **Deployment:** GitHub Pages hosts the frontend application.

## Getting Started

### Prerequisites

- Visual Studio Code
- Git
- A modern web browser
- A Supabase account

### Installation

**1. Clone the repository**

```bash
git clone https://github.com/adityapathak-19/AttendSafe.git
```

**2. Navigate to the project directory**

```bash
cd AttendSafe
```

**3. Open the project in Visual Studio Code**

```bash
code .
```

**4. Configure Supabase**

Create a Supabase project and configure the required authentication settings, database tables and Row Level Security policies.

Set the Supabase project URL and publishable key in the frontend configuration.

Never expose your Supabase service-role or secret key in frontend code.

**5. Run the application**

Open `index.html` using the Visual Studio Code Live Server extension.

Alternatively, access the deployed application:

https://adityapathak-19.github.io/AttendSafe/

## Project Structure

```text
AttendSafe/
│
├── index.html
├── auth.html
├── forgot-password.html
├── reset-password.html
│
├── style.css
├── script.js
│
├── screenshots/
│   ├── dashboard.png
│   ├── attendance.png
│   └── analytics.png
│
├── README.md
└── .gitignore
```

## Security

- Authentication is managed through Supabase Auth.
- Database access is protected through configured Row Level Security policies.
- Student data is associated with authenticated user accounts.
- Only public publishable credentials should be used in frontend configuration.
- Secret and service-role credentials must never be exposed publicly.

## Future Improvements

Potential future enhancements include:

- Advanced attendance reporting.
- Additional dashboard customisation.
- Improved mobile experience.
- More automated attendance management.
- Enhanced analytics and visualisations.

## Author

**Aditya Raj Pathak**

/ Computer Science Project

- **GitHub:** [adityapathak-19](https://github.com/adityapathak-19)
- **Project Repository:** [AttendSafe](https://github.com/adityapathak-19/AttendSafe)
- **Live Application:** [AttendSafe – Live Demo](https://adityapathak-19.github.io/AttendSafe/)

---

<p align="center">
  <strong>AttendSafe – Track Smart. Stay Present. Stay Ahead.</strong>
</p>