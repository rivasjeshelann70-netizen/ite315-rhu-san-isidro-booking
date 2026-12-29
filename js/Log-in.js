/* ============================================
   RHU SAN ISIDRO
   LOGIN PAGE
   jQuery INTERACTIVITY
============================================ */

$(document).ready(function () {


    /* ========================================
       1. SHOW / HIDE PASSWORD
    ======================================== */

    $(".password-toggle").on("click", function () {

        const button = $(this);

        const targetId =
            button.attr("data-target");

        const passwordInput =
            $("#" + targetId);

        const icon =
            button.find("i");


        if (passwordInput.attr("type") === "password") {

            passwordInput.attr(
                "type",
                "text"
            );


            icon
                .removeClass("bi-eye")
                .addClass("bi-eye-slash");


            button.attr(
                "aria-label",
                "Hide password"
            );

        } else {

            passwordInput.attr(
                "type",
                "password"
            );


            icon
                .removeClass("bi-eye-slash")
                .addClass("bi-eye");


            button.attr(
                "aria-label",
                "Show password"
            );

        }

    });



    /* ========================================
       2. LIVE USERNAME VALIDATION
    ======================================== */

    $("#username").on("input", function () {

        const email =
            $(this).val().trim();

        const pattern =
            /^[^\s@]+@[^\s@]+\.[^\s@]+$/;


        $(this)
            .toggleClass(
                "is-valid",
                pattern.test(email)
            )
            .toggleClass(
                "is-invalid",
                !pattern.test(email) && email.length > 0
            );

    });



    /* ========================================
       3. LIVE PASSWORD VALIDATION
    ======================================== */

    $("#password").on("input", function () {

        const password =
            $(this).val();


        $(this)
            .toggleClass(
                "is-valid",
                password.length >= 8
            )
            .toggleClass(
                "is-invalid",
                password.length > 0 && password.length < 8
            );

    });



    /* ========================================
       4. CONFIRM LOGIN CHECKBOX
    ======================================== */

    $("#confirmLogin").on("change", function () {

        $(this)
            .toggleClass(
                "is-valid",
                $(this).is(":checked")
            )
            .toggleClass(
                "is-invalid",
                !$(this).is(":checked")
            );

    });



    /* ========================================
       5. LOGIN FORM VALIDATION
    ======================================== */

    $("#loginForm").on("submit", function (event) {

        event.preventDefault();


        const form = this;

        const email =
            $("#username").val().trim();

        const password =
            $("#password").val();

        const isConfirmed =
            $("#confirmLogin").is(":checked");


        const emailPattern =
            /^[^\s@]+@[^\s@]+\.[^\s@]+$/;


        let valid = true;


        /* -------------------------------------
           USERNAME
        ------------------------------------- */

        if (!emailPattern.test(email)) {

            $("#username")
                .addClass("is-invalid")
                .removeClass("is-valid");

            valid = false;

        } else {

            $("#username")
                .removeClass("is-invalid")
                .addClass("is-valid");

        }


        /* -------------------------------------
           PASSWORD
        ------------------------------------- */

        if (password.length < 8) {

            $("#password")
                .addClass("is-invalid")
                .removeClass("is-valid");

            valid = false;

        } else {

            $("#password")
                .removeClass("is-invalid")
                .addClass("is-valid");

        }


        /* -------------------------------------
           CONFIRM LOGIN
        ------------------------------------- */

        if (!isConfirmed) {

            $("#confirmLogin")
                .addClass("is-invalid")
                .removeClass("is-valid");

            valid = false;

        } else {

            $("#confirmLogin")
                .removeClass("is-invalid")
                .addClass("is-valid");

        }


        /* -------------------------------------
           STOP IF INVALID
        ------------------------------------- */

        if (!valid) {

            return;

        }


        /* =====================================
           LOGIN SUCCESS
        ===================================== */

        $.ajax({
            url: '../api/login.php',
            type: 'POST',
            data: {
                email: email,
                password: password
            },
            dataType: 'json',
            success: function (response) {
                if (response.ok) {
                    $('#loginSuccessModal').modal('show');
                    $('#welcomeMessage').text(response.message);
                    setTimeout(function () {
                        window.location.href = response.redirect || 'home.php';
                    }, 1200);
                } else {
                    alert(response.message || 'Login failed.');
                }
            },
            error: function (xhr) {
                const message = xhr.responseJSON && xhr.responseJSON.message;
                alert(message || 'Unable to connect to the login server. Check that Apache and MySQL are running.');
            }
        });


    });



    /* ========================================
       6. FORGOT PASSWORD
    ======================================== */

    $("#resetPasswordBtn").on("click", function () {

        const email =
            $("#resetEmail").val().trim();


        if (!email) {

            $("#resetMessage")
                .text(
                    "Please enter your email."
                );

            return;

        }


        $("#resetMessage")
            .text(
                "Password reset instructions have been sent to " +
                email +
                "."
            );

    });



    /* ========================================
       7. GOOGLE BUTTON
    ======================================== */

    $(".google-btn").on("click", function (event) {

        event.preventDefault();

        const button = $(this);


        button.css(
            "transform",
            "scale(0.96)"
        );


        setTimeout(function () {

            button.css(
                "transform",
                "scale(1)"
            );


            alert(
                "Google login will be connected to your authentication system."
            );

        }, 200);

    });



    /* ========================================
       8. FACEBOOK BUTTON
    ======================================== */

    $(".facebook-btn").on("click", function (event) {

        event.preventDefault();

        const button = $(this);


        button.css(
            "transform",
            "scale(0.96)"
        );


        setTimeout(function () {

            button.css(
                "transform",
                "scale(1)"
            );


            alert(
                "Facebook login will be connected to your authentication system."
            );

        }, 200);

    });



    /* ========================================
       9. BACK TO TOP
    ======================================== */

    $(window).on("scroll", function () {

        if ($(window).scrollTop() > 200) {

            $("#backToTop").fadeIn(300);

        } else {

            $("#backToTop").fadeOut(300);

        }

    });


    $("#backToTop").on("click", function () {

        $("html, body").animate(
            {
                scrollTop: 0
            },
            700
        );

    });



    /* ========================================
       10. PAGE LOADED
    ======================================== */

    console.log(
        "RHU San Isidro Login page loaded successfully."
    );

});
