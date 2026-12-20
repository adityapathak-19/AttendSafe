
# AttendSafe – Student Attendance Management System

AttendSafe is a web-based student attendance management application designed to help students track, manage, and monitor their attendance across multiple subjects.

The application provides manual attendance entry, daily attendance tracking, and a dashboard for monitoring attendance performance.

## Features

- **Multiple Subjects:** Manage attendance for different subjects.
- **Manual Attendance:** Enter the number of classes attended and total classes.
- **Daily Attendance Tracking:** Mark attendance as Present or Absent.
- **Attendance Percentage:** Automatically calculate attendance percentages.
- **Dashboard:** View overall attendance statistics and subject-wise progress.
- **Attendance Modes:** Switch between manual and daily tracking for individual subjects.
- **Persistent Storage:** Attendance records are saved in browser Local Storage and remain available after refreshing or reopening the browser.

## Technologies Used

- HTML5 – Webpage structure
- CSS3 – Styling and responsive layout
- JavaScript – Application functionality and calculations
- Browser Local Storage – Local data persistence
- Git – Version control
- GitHub – Source code hosting

## Getting Started

### 1. Clone the repository

```bash
git clone https://github.com/adityapathak-19/AttendSafe.git
```

### 2. Open the project folder

```bash
cd AttendSafe
```

### 3. Run the application

Open `index.html` in your web browser.

You can also open the project in Visual Studio Code and use the Live Server extension.

## Data Storage

AttendSafe currently uses browser Local Storage to save attendance information.

This means:
- Data remains available after refreshing the page.
- Data is stored locally in the browser.
- Data does not automatically synchronize across different devices or browsers.

## Project Structure

```text
AttendSafe/
│
├── index.html
├── style.css
├── script.js
├── .gitignore
└── README.md
```

## Future Improvements

- Student registration and login
- Cloud database integration
- Cross-device # AttendSafe

### Student Attendance Management System

A web-based attendance management platform that helps students track attendance, manage multiple subjects, monitor academic participation and access attendance insights.

<p align="center">
  <a href="https://adityapathak-19.github.io/AttendSafe/">
    <strong>Live Demo</strong>
  </a>
  &nbsp; | &nbsp;
  <a href="https://github.com/adityapathak-19/AttendSafe">
    <strong>GitHub Repository</strong>
  </a>
</p>

---

## Overview

AttendSafe is designed to make student attendance management simpler and more accessible. Students can maintain attendance records across multiple subjects, monitor their attendance percentages and access their records through a cloud-connected dashboard.

The application combines a responsive frontend with Supabase authentication and cloud database services.

## Features

- **Student Authentication:** Secure registration and login using Supabase Auth.
- **Cloud Database:** Store and retrieve student attendance data through Supabase.
- **Multiple Subjects:** Create and manage attendance records for different subjects.
- **Manual Attendance:** Enter attended classes and total conducted classes.
- **Daily Attendance:** Record attendance as Present or Absent.
- **Attendance Statistics:** Monitor overall and subject-wise attendance percentages.
- **Student Profile:** Display registered student account information.
- **Smart Attendance Insights:** View useful attendance-related insights.
- **Monthly Calendar:** Review attendance records through a monthly calendar.
- **Analytics:** Monitor attendance trends.
- **CSV and PDF Export:** Export attendance information for reporting and record keeping.
- **Browser Notifications:** Receive attendance-related reminders.
- **Responsive Dashboard:** Access the application through desktop and mobile browsers.

## Technology Stack

| Technology | Purpose |
|---|---|
| HTML5 | Application structure |
| CSS3 | Styling and responsive design |
| JavaScript | Application logic and interactivity |
| Supabase | Authentication and cloud database |
| Git | Version control |
| GitHub | Source code hosting |
| GitHub Pages | Application deployment |

## Project Architecture

AttendSafe uses a frontend-and-cloud architecture.

1. The frontend is built using HTML, CSS and JavaScript.
2. Supabase Auth manages student authentication.
3. Supabase Database stores application records.
4. Row Level Security (RLS) helps restrict database access to authorised users.
5. GitHub Pages hosts the frontend application.

## Getting Started

### Prerequisites

- A modern web browser.
- Visual Studio Code.
- Git.
- A Supabase account and project.

### 1. Clone the repository

```bash
git clone https://github.com/adityapathak-19/AttendSafe.git
```

### 2. Open the project

```bash
cd AttendSafe
```

Open the folder in Visual Studio Code.

### 3. Configure Supabase

Create a Supabase project and configure the required database tables, authentication settings and Row Level Security policies.

Configure the Supabase project URL and publishable key in the application's frontend configuration.

**Important:** Never expose your Supabase service-role or secret key in frontend code.

### 4. Run the application

Use the Live Server extension in Visual Studio Code to launch `index.html`.

The application can also be accessed through the deployed version:

https://adityapathak-19.github.io/AttendSafe/

## Project Structure

```text
AttendSafe/
│
├── index.html
├── auth.html
├── forgot-password.html
├── reset-password.html
├── style.css
├── script.js
├── README.md
├── .gitignore
│
└── Additional backup and project files
```

## Security

- Authentication is handled through Supabase Auth.
- Database access should be protected using Row Level Security policies.
- Student records are intended to remain isolated between authenticated users.
- Frontend applications should only contain public publishable credentials, never secret service-role keys.

## Future Scope

Potential improvements include:

- Advanced attendance analytics.
- Improved dashboard personalisation.
- Additional reporting options.
- Better mobile experience.
- More automated attendance management capabilities.

## Author

**Aditya Raj Pathak**

- GitHub: https://github.com/adityapathak-19
- Project: AttendSafe

---

If you find AttendSafe useful, consider giving the repository a ⭐ on GitHub.
attendance synchronization
- Attendance data export and backup
- Enhanced analytics and reporting

## Author

**Aditya Raj Pathak**

GitHub: [@adityapathak-19](https://github.com/adityapathak-19)

---

If you find this project useful, consider giving the repository a star!
