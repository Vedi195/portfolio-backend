// IMPORTS
const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
require("dotenv").config();
const nodemailer = require("nodemailer");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

// APP SETUP
const app = express();
app.use(cors());
app.use(express.json());

// MONGO DB CONNECTION
mongoose
  .connect(process.env.MONGO_URI)
  .then(() => console.log("MongoDB Connected"))
  .catch((err) => console.log(err));

// CONTACT SCHEMA
const ContactSchema = new mongoose.Schema({
  name: String,
  email: String,
  message: String,
  date: { type: Date, default: Date.now }
});

const Contact = mongoose.model("Contact", ContactSchema);

// EMAIL TRANSPORTER
const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: process.env.ADMIN_EMAIL,
    pass: process.env.ADMIN_EMAIL_PASS
  }
});

// CONTACT FORM API (SAVE + EMAIL)
app.post("/contact", async (req, res) => {
  try {
    const { name, email, message } = req.body;

    // Save in DB
    const newMessage = new Contact({ name, email, message });
    await newMessage.save();

    // Send Email to Admin
    await transporter.sendMail({
      from: email,
      to: process.env.ADMIN_EMAIL,
      subject: "New Contact Message",
      text: `From: ${name}\nEmail: ${email}\nMessage: ${message}`
    });

    res.json({ success: true, message: "Message sent successfully!" });
  } catch (err) {
    console.log(err);
    res.json({ success: false, message: "Error sending message." });
  }
});

// AUTH MIDDLEWARE
function verifyToken(req, res, next) {
  const token = req.headers["authorization"];
  if (!token) return res.status(401).json({ message: "No token found" });

  jwt.verify(token, process.env.JWT_SECRET, (err) => {
    if (err) return res.status(403).json({ message: "Invalid token" });
    next();
  });
}

// ADMIN LOGIN
app.post("/admin/login", (req, res) => {
  const { username, password } = req.body;

  if (
    username === process.env.ADMIN_USERNAME &&
    password === process.env.ADMIN_PASSWORD
  ) {
    const token = jwt.sign(
      { username },
      process.env.JWT_SECRET,
      { expiresIn: "24h" }
    );

    return res.json({ success: true, token });
  }

  res.json({ success: false, message: "Incorrect username or password" });
});

// GET ALL MESSAGES
app.get("/admin/messages", verifyToken, async (req, res) => {
  const messages = await Contact.find().sort({ date: -1 });
  res.json(messages);
});

// DELETE MESSAGE
app.delete("/admin/messages/:id", verifyToken, async (req, res) => {
  await Contact.findByIdAndDelete(req.params.id);
  res.json({ success: true, message: "Message deleted" });
});

// RUN SERVER
app.listen(process.env.PORT, () =>
  console.log(`Server running on PORT ${process.env.PORT}`)
);
