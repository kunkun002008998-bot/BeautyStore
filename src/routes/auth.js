const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { v4: uuid } = require("uuid");
const { query, sql } = require("../db");
const { jwtSecret } = require("../config");
const router = express.Router();

router.post("/register", async (req, res, next) => {
  try {
    const { fullName, email, password, phone } = req.body;
    if (!fullName || !email || !password || password.length < 8) return res.status(400).json({ message: "Vui lòng nhập họ tên, email và mật khẩu tối thiểu 8 ký tự." });
    const pool = await require("../db").getPool();
    const exists = await pool.request().input("email", sql.NVarChar(255), email.trim().toLowerCase()).query("SELECT id FROM dbo.Users WHERE email=@email");
    if (exists.recordset.length) return res.status(409).json({ message: "Email đã được sử dụng." });
    const hash = await bcrypt.hash(password, 12);
    const id = uuid();
    await pool.request().input("id", sql.UniqueIdentifier, id).input("name", sql.NVarChar(150), fullName)
      .input("email", sql.NVarChar(255), email.trim().toLowerCase()).input("hash", sql.NVarChar(255), hash)
      .input("phone", sql.NVarChar(30), phone || null)
      .query("INSERT dbo.Users(id,full_name,email,password_hash,phone,role) VALUES(@id,@name,@email,@hash,@phone,'customer')");
    const token = jwt.sign({ id, email, role: "customer" }, jwtSecret, { expiresIn: "7d" });
    res.status(201).json({ token, user: { id, fullName, email, role: "customer" } });
  } catch (e) { next(e); }
});
router.post("/login", async (req, res, next) => {
  try {
    const { email, password } = req.body;
    const pool = await require("../db").getPool();
    const r = await pool.request().input("email", sql.NVarChar(255), String(email || "").toLowerCase()).query("SELECT TOP 1 * FROM dbo.Users WHERE email=@email AND is_active=1");
    const user = r.recordset[0];
    if (!user || !(await bcrypt.compare(password || "", user.password_hash))) return res.status(401).json({ message: "Email hoặc mật khẩu không đúng." });
    const token = jwt.sign({ id: user.id, email: user.email, role: user.role }, jwtSecret, { expiresIn: "7d" });
    res.json({ token, user: { id: user.id, fullName: user.full_name, email: user.email, role: user.role } });
  } catch (e) { next(e); }
});
module.exports = router;
