document.addEventListener("DOMContentLoaded", () => {

  const form = document.getElementById("forgotPasswordForm");
  const emailInput = document.getElementById("email");

  form.addEventListener("submit", async (e) => {
    e.preventDefault();

    const email = emailInput.value.trim();

    if (!email) {
      Utils.toast("Please enter your email address.", "error");
      return;
    }

    const { error } = await sb.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}${window.location.pathname.replace("forgot-password.html", "reset-password.html")}`
    });

    if (error) {
      console.error(error);
      Utils.toast(error.message, "error");
      return;
    }

    Utils.toast(
      "Password reset link sent! Please check your email.",
      "success"
    );

    form.reset();
  });

});