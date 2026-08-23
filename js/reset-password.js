document.addEventListener("DOMContentLoaded", () => {

  const form = document.getElementById("resetPasswordForm");

  form.addEventListener("submit", async (e) => {

    e.preventDefault();

    const newPassword =
      document.getElementById("newPassword").value;

    const confirmPassword =
      document.getElementById("confirmPassword").value;

    if (newPassword.length < 6) {

      Utils.toast(
        "Password must be at least 6 characters.",
        "error"
      );

      return;
    }

    if (newPassword !== confirmPassword) {

      Utils.toast(
        "Passwords do not match.",
        "error"
      );

      return;
    }

    const { error } = await sb.auth.updateUser({
      password: newPassword
    });

    if (error) {

      console.error(error);

      Utils.toast(
        error.message,
        "error"
      );

      return;
    }

    Utils.toast(
      "Password changed successfully!",
      "success"
    );

    setTimeout(async () => {

      await sb.auth.signOut();

      window.location.href = "login.html";

    }, 1500);

  });

});