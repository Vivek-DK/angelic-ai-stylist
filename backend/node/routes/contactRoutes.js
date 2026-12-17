const express = require("express");

const nodemailer = require("nodemailer");

const auth = require(
  "../middleware/auth"
);

const escapeHtml = require(
  "../utils/escapeHtml"
);

const {
  validateContact,
  safeAccountName,
  safeReplyTo
} = require(
  "../validators/contactValidator"
);

const router = express.Router();

// Fixed server-side (P5): the client can never choose these.
const CONTACT_RECIPIENT =
  process.env.CONTACT_EMAIL || process.env.MAIL_USER;

const CONTACT_SUBJECT = "Angelic Contact Request";

// Rate limit: contactLimiter (server.js), in-memory per IP.

router.post(
  "/",
  auth,
  async (req, res) => {

    try {

      const {
        value,
        error
      } = validateContact(req.body);

      if (error) {

        return res.status(400).json({

          success: false,

          message: error
        });
      }

      const {
        phone,
        message
      } = value;

      const name =
        safeAccountName(req.user.name);

      const email =
        safeReplyTo(req.user.email);

      const transporter =
        nodemailer.createTransport({

          service: "gmail",

          auth: {

            user:
              process.env.MAIL_USER,

            pass:
              process.env.MAIL_PASS
          }
        });

      const safe = {
        name: escapeHtml(name),
        email: escapeHtml(email || "N/A"),
        phone: escapeHtml(phone || "N/A"),
        // Escaped first, then line breaks kept for readability.
        message: escapeHtml(message).replace(/\r?\n/g, "<br>")
      };

      const mailOptions = {

        from:
          `"Angelic Contact Form" <${process.env.MAIL_USER}>`,

        replyTo: email,

        to: CONTACT_RECIPIENT,

        subject: CONTACT_SUBJECT,

        text: [
          "New Contact Message",
          "",
          `Name: ${name}`,
          `Email: ${email || "N/A"}`,
          `Phone: ${phone || "N/A"}`,
          "",
          "Message:",
          message
        ].join("\n"),

        html: `

          <div style="font-family: Arial;">

            <h2>
              New Contact Message
            </h2>

            <p>
              <strong>Name:</strong>
              ${safe.name}
            </p>

            <p>
              <strong>Email:</strong>
              ${safe.email}
            </p>

            <p>
              <strong>Phone:</strong>
              ${safe.phone}
            </p>

            <p>
              <strong>Message:</strong>
            </p>

            <p>
              ${safe.message}
            </p>

          </div>
        `
      };

      await transporter.sendMail(
        mailOptions
      );

      return res.status(200).json({

        success: true,

        message:
          "Message sent successfully"
      });

    } catch (error) {

      // Name and code only: never the message body or credentials.
      console.log(

        "CONTACT MAIL ERROR:",

        error?.name,

        error?.code
      );

      return res.status(500).json({

        success: false,

        message:
          "Failed to send message"
      });
    }
  }
);

module.exports = router;
