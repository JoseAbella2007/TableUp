import nodemailer from "nodemailer";

const transporter = nodemailer.createTransport({
    service: "gmail",
    auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.PASSWORD_USER,
    },
});
console.log("EMAIL_USER configurado:", Boolean(process.env.EMAIL_USER));
console.log("PASSWORD_USER configurado:", Boolean(process.env.PASSWORD_USER));

export default transporter;