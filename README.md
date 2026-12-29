# Krishok Bazar – Backend

Krishok Bazar is a farm-to-home harvest pre-order platform designed to connect farmers directly with buyers.

This repository contains the backend application. It handles authentication, user management, crop information, harvest batches, orders, payments, and AI assistant requests.

The backend provides REST API endpoints used by the frontend application.

## Live API

https://krishok-bazar-server.vercel.app

## GitHub Repository

https://github.com/CoderYeasin2004/krishok-bazar-server

## Features

- User registration and authentication.
- Google authentication with Better Auth.
- Role-based access control for buyers, operators, and administrators.
- User management and operator verification.
- Crop management with CRUD operations.
- Harvest batch creation and management.
- Public API for browsing available harvest batches.
- Order management and batch-related order information.
- Payment processing through SSLCommerz.
- Operator dashboard statistics.
- Admin dashboard statistics and management APIs.
- AI Harvest Assistant integration with Google Gemini.
- MongoDB database integration.

## Technologies Used

- Node.js
- Express.js
- TypeScript
- MongoDB Native Driver
- Better Auth
- MongoDB Adapter
- Google Gemini API
- SSLCommerz

## Getting Started

### Prerequisites

Make sure you have installed:

- Node.js
- npm
- MongoDB database

### Installation

Clone the repository:

```bash
git clone https://github.com/CoderYeasin2004/krishok-bazar-server.git
```

Go to the project directory:

```bash
cd krishok-bazar-server
```

Install dependencies:

```bash
npm install
```

### Environment Variables

Create a `.env` file in the root directory and configure the required environment variables:

```env
PORT=5000
NODE_ENV=development

MONGODB_URI=YOUR_MONGODB_CONNECTION_STRING

BETTER_AUTH_SECRET=YOUR_BETTER_AUTH_SECRET
BETTER_AUTH_URL=http://localhost:5000

FRONTEND_URL=http://localhost:3000

GEMINI_API_KEY=YOUR_GEMINI_API_KEY
```

Add the SSLCommerz credentials using the environment variable names configured in the project.

Do not share or commit your environment variables or secret credentials.

### Run the Development Server

```bash
npm run dev
```

The backend will run at:

http://localhost:5000

### Build the Project

```bash
npm run build
```

### Start the Production Server

```bash
npm start
```

## Database

The project uses MongoDB as its database.

The main application collections include:

- **Users:** Stores user account information, roles, and verification status.
- **Crops:** Stores crop names, categories, and related information.
- **Batches:** Stores harvest batch details, prices, quantities, and availability.
- **Orders:** Stores buyer pre-order information.
- **Payments:** Stores payment and transaction information.

Better Auth also manages its required authentication data.

## API Overview

The backend provides API functionality for:

- Authentication and user management.
- Crop management.
- Harvest batch management.
- Public harvest batch browsing.
- Order management.
- Payment processing.
- Operator statistics.
- Admin management and statistics.
- AI chat requests.

All API routes are organized under the `/api/v1` prefix, except Better Auth routes.

## Frontend

This backend is connected to the Krishok Bazar frontend application.

Frontend repository:
https://github.com/CoderYeasin2004/krishok-bazar-client

Live website:
https://krishok-bazar-client.vercel.app

## Deployment

The backend is deployed on Vercel.

Live API URL:
https://krishok-bazar-server.vercel.app

---