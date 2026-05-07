# Node.js + Amazon S3 File Upload API

A production-ready Express.js REST API that implements the full flow:
**Client → Validate → Process → S3 Upload → Save Metadata → Return URL**

---

## 📁 Project Structure

```
s3-upload-app/
├── server.js               # Entry point
├── config/
│   └── index.js            # Centralised config from .env
├── middleware/
│   ├── auth.js             # JWT authentication (Step 3a)
│   └── upload.js           # Multer file-type & size validation (Step 3b/c)
├── models/
│   └── FileRecord.js       # MongoDB schema for file metadata (Step 6)
├── routes/
│   ├── auth.js             # Demo login endpoint
│   └── upload.js           # Full upload pipeline (Steps 2–7)
└── services/
    ├── s3Service.js        # Process + upload to S3 (Steps 4 & 5)
    └── dbService.js        # Save metadata to MongoDB (Step 6)
```

---

## ⚙️ Setup

### 1. Install dependencies
```bash
npm install
```

### 2. Configure environment
```bash
cp .env.example .env
# Edit .env with your AWS credentials, S3 bucket name, and MongoDB URI
```

### 3. Start the server
```bash
npm run dev    # Development (nodemon)
npm start      # Production
```

---

## 🔑 AWS IAM Policy (Least Privilege)

Attach this policy to the IAM user/role used by this app:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": ["s3:PutObject", "s3:DeleteObject", "s3:GetObject"],
      "Resource": "arn:aws:s3:::YOUR_BUCKET_NAME/*"
    }
  ]
}
```

---

## 📡 API Endpoints

### POST `/api/auth/login`
Get a JWT token (demo – swap with real auth in production).

**Request body:**
```json
{ "userId": "user123", "email": "test@example.com" }
```

**Response:**
```json
{ "success": true, "token": "<jwt>", "expiresIn": "7d" }
```

---

### POST `/api/upload`
Upload a file to S3.

**Headers:**
```
Authorization: Bearer <jwt>
Content-Type: multipart/form-data
```

**Form fields:**
| Field | Type   | Required | Description        |
|-------|--------|----------|--------------------|
| file  | File   | ✅        | The file to upload |

**Query params (optional):**
| Param     | Default | Description                            |
|-----------|---------|----------------------------------------|
| resize    | false   | Resize/compress images before upload   |
| maxWidth  | 1920    | Max image width (px)                   |
| maxHeight | 1080    | Max image height (px)                  |
| quality   | 85      | JPEG/PNG/WebP quality (1–100)          |

**Example (curl):**
```bash
curl -X POST http://localhost:3000/api/upload \
  -H "Authorization: Bearer <jwt>" \
  -F "file=@/path/to/image.jpg" \
  "?resize=true&maxWidth=800"
```

**Success response (201):**
```json
{
  "success": true,
  "message": "File uploaded successfully.",
  "data": {
    "id": "665f1a...",
    "fileName": "photo.jpg",
    "fileKey": "uploads/user123/uuid-v4.jpg",
    "fileUrl": "https://bucket.s3.amazonaws.com/uploads/user123/uuid.jpg",
    "fileType": "image/jpeg",
    "fileSize": 204800,
    "uploadDate": "2026-05-07T10:00:00.000Z"
  }
}
```

**Error response (400/401/500):**
```json
{ "success": false, "message": "Reason here." }
```

---

### GET `/api/upload/my-files`
Get files uploaded by the authenticated user.

**Query params:** `?page=1&limit=20`

---

### DELETE `/api/upload/:fileKey`
Delete a file from S3 and the database.

---

## ☁️ Optional: CloudFront CDN

Set `CLOUDFRONT_DOMAIN` in `.env` to serve files via CloudFront instead of direct S3 URLs. All returned `fileUrl` values will automatically use the CDN domain.

---

## 🗂 Database Fields Stored (Step 6)

| Field        | Description                  |
|--------------|------------------------------|
| fileName     | UUID-based filename          |
| originalName | Original uploaded filename   |
| fileKey      | S3 object key                |
| fileUrl      | Public/CDN URL               |
| fileType     | MIME type                    |
| fileSize     | Size in bytes                |
| uploadedBy   | User ID from JWT             |
| bucket       | S3 bucket name               |
| createdAt    | Upload timestamp             |
