import ejs from "ejs";

export const newUserWelcomeTemplate = (
	firstName,
	lastName,
	email,
	password,
	frontendUrl
) => {
	const template = `
  <!DOCTYPE html>
  <html>
  <head>
    <meta charset="UTF-8" />
    <style>
      body {
        font-family: Arial, Helvetica, sans-serif;
        background-color: #f4f6f8;
        padding: 20px;
      }

      .container {
        max-width: 600px;
        margin: auto;
        background: #ffffff;
        border-radius: 8px;
        padding: 30px;
        box-shadow: 0 2px 10px rgba(0,0,0,0.05);
      }

      .header {
        text-align: center;
        margin-bottom: 20px;
      }

      .header h1 {
        color: #1976d2;
        margin: 0;
      }

      .content {
        font-size: 15px;
        color: #444;
        line-height: 1.6;
      }

      .credentials {
        background: #f5f7fa;
        border-radius: 6px;
        padding: 15px;
        margin: 20px 0;
      }

      .credentials p {
        margin: 5px 0;
      }

      .button {
        display: inline-block;
        padding: 12px 20px;
        background: #1976d2;
        color: #ffffff;
        text-decoration: none;
        border-radius: 6px;
        margin-top: 10px;
      }

      .footer {
        text-align: center;
        margin-top: 30px;
        font-size: 12px;
        color: #888;
      }
    </style>
  </head>

  <body>

  <div class="container">

    <div class="header">
      <h1>Welcome to Codequotient OAMS 🎉</h1>
    </div>

    <div class="content">
      <p>Hello <strong><%= firstName %> <%= lastName %></strong>,</p>

      <p>Your account has been successfully created.</p>

      <p>You can login using the credentials below:</p>

      <div class="credentials">
        <p><strong>Email:</strong> <%= email %></p>
        <p><strong>Password:</strong> <%= password %></p>
      </div>

      <p>Click below to login:</p>

      <a class="button" href="<%= frontendUrl %>">
        Login to OAMS
      </a>

      <p style="margin-top:20px;">
        Please change your password after logging in.
      </p>

      <p>Best Regards,<br/>Codequotient Team</p>
    </div>

    <div class="footer">
      © <%= new Date().getFullYear() %> Codequotient OAMS
    </div>

  </div>

  </body>
  </html>
  `;

	return ejs.render(template, {
		firstName,
		lastName,
		email,
		password,
		frontendUrl,
	});
};

export const resetPasswordTemplate = (firstName, resetLink) => {
	const template = `
	<!DOCTYPE html>
	<html>
	<body style="font-family: Arial, Helvetica, sans-serif; background:#f4f6f8; padding:20px;">

	<div style="max-width:600px;margin:auto;background:#ffffff;padding:25px;border-radius:6px">

	<h2 style="color:#1976d2;">Password Reset Request</h2>

	<p>Hello <b><%= firstName %></b>,</p>

	<p>You requested to reset your password.</p>

	<p>Click the button below to reset your password:</p>

	<p>
	<a href="<%= resetLink %>"><%= resetLink %></a>
	</p>

	<p>If you did not request this, please ignore this email.</p>

	</div>

	</body>
	</html>
	`;

	return ejs.render(template, {
		firstName,
		resetLink,
	});
};
