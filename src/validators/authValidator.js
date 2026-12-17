import Joi from "joi";


// ==========================================
// LOGIN VALIDATION
// ==========================================

export const loginSchema =
  Joi.object({

    email: Joi.string()

      .email({

        tlds: {
          allow: false
        }
      })

      .required()

      .messages({

        "string.empty":
          "Email is required",

        "string.email":
          "Invalid email format"
      }),

    password: Joi.string()

      .min(6)

      .required()

      .messages({

        "string.empty":
          "Password is required",

        "string.min":
          "Password must be at least 6 characters"
      })
  });


// ==========================================
// SIGNUP VALIDATION
// ==========================================

export const signupSchema =
  Joi.object({

    name: Joi.string()

      .min(2)

      // Matches the backend signup schema (2–50).
      .max(50)

      .required()

      .messages({

        "string.empty":
          "Name is required",

        "string.min":
          "Name must be at least 2 characters",

        "string.max":
          "Name must be 50 characters or fewer"
      }),

    email: Joi.string()

      .email({

        tlds: {
          allow: false
        }
      })

      .required()

      .messages({

        "string.empty":
          "Email is required",

        "string.email":
          "Invalid email format"
      }),

    password: Joi.string()

      .min(6)

      .max(30)

      .pattern(
        /^(?=.*[A-Za-z])(?=.*\d).+$/
      )

      .required()

      .messages({

        "string.empty":
          "Password is required",

        "string.min":
          "Password must be at least 6 characters",

        "string.max":
          "Password must be 30 characters or fewer",

        "string.pattern.base":
          "Password must contain letters and numbers"
      }),

    // Optional here because step 1 validates without it; the signup step
    // checks it is present before submitting.
    otp: Joi.string()

      .length(6)

      .pattern(/^\d+$/)

      .messages({

        "string.empty":
          "Enter the 6-digit code",

        "string.length":
          "OTP must be 6 digits",

        "string.pattern.base":
          "OTP must be 6 digits"
      })
  });