/* ============================================
   RHU SAN ISIDRO
   SIGN UP PAGE
   jQuery INTERACTIVITY
============================================ */

$(document).ready(function () {


    /* ========================================
       1. SHOW / HIDE PASSWORD
    ======================================== */

    $(".password-toggle").on("click", function () {

        const button = $(this);

        const targetId = button.attr("data-target");

        const passwordInput = $("#" + targetId);

        const icon = button.find("i");


        if (passwordInput.attr("type") === "password") {

            passwordInput.attr("type", "text");

            icon
                .removeClass("bi-eye")
                .addClass("bi-eye-slash");

            button.attr(
                "aria-label",
                "Hide password"
            );

        } else {

            passwordInput.attr("type", "password");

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
       2. PASSWORD VALIDATION
    ======================================== */

    $("#password").on("input", function () {

        const password = $(this).val();

        if (password.length >= 8) {

            $(this)
                .removeClass("is-invalid")
                .addClass("is-valid");

        } else {

            $(this)
                .removeClass("is-valid")
                .addClass("is-invalid");

        }

        checkPasswordMatch();

    });



    /* ========================================
       3. CONFIRM PASSWORD VALIDATION
    ======================================== */

    $("#confirmPassword").on("input", function () {

        checkPasswordMatch();

    });


    function checkPasswordMatch() {

        const password =
            $("#password").val();

        const confirmPassword =
            $("#confirmPassword").val();


        if (
            confirmPassword.length > 0
        ) {
            $("#confirmPassword").toggleClass("is-valid", password === confirmPassword && password.length >= 8);
            $("#confirmPassword").toggleClass("is-invalid", password !== confirmPassword || password.length < 8);
        }
    }



    /* ========================================
       4. LIVE INPUT VALIDATION
    ======================================== */

    $("#firstName, #lastName, #email").on(
        "input",
        function () {

            if (this.checkValidity()) {

                $(this)
                    .removeClass("is-invalid")
                    .addClass("is-valid");

            } else {

                $(this)
                    .removeClass("is-valid")
                    .addClass("is-invalid");

            }

        }
    );



    /* ========================================
       5. TERMS CHECKBOX
    ======================================== */

    $("#terms").on("change", function () {

        $(this).toggleClass("is-valid", $(this).is(":checked"));
        $(this).toggleClass("is-invalid", !$(this).is(":checked"));

    });



    /* ========================================
       6. FORM SUBMISSION
    ======================================== */

    $("#signupForm").on("submit", function (event) {
        event.preventDefault();

        const form = this;
        const firstName = $("#firstName").val().trim();
        const lastName = $("#lastName").val().trim();
        const email = $("#email").val().trim();
        const password = $("#password").val();
        const confirmPassword = $("#confirmPassword").val();
        const termsAccepted = $("#terms").is(":checked");


        /* Validate Bootstrap form */

        if (!form.checkValidity() || password.length < 8 || password !== confirmPassword || !termsAccepted) {

            event.preventDefault();
            $(form).addClass("was-validated");
            if (password.length < 8) {
                $("#password").addClass("is-invalid");
            }
            if (password !== confirmPassword) {
                $("#confirmPassword").addClass("is-invalid");
            }
            if (!termsAccepted) {
                $("#terms").addClass("is-invalid");
            }
            return;
        }

        $.ajax({
            url: '../api/signup.php',
            type: 'POST',
            data: {
                firstName: firstName,
                lastName: lastName,
                email: email,
                password: password
            },
            dataType: 'json',
            success: function (response) {
                if (response.ok) {
                    $('#successModal').modal('show');
                    setTimeout(function () {
                        window.location.href = response.redirect || 'home.php';
                    }, 1200);
                } else {
                    alert(response.message || 'Sign up failed.');
                }
            },
            error: function (xhr) {
                const message = xhr.responseJSON && xhr.responseJSON.message;
                alert(message || 'Unable to connect to the sign-up server. Check that Apache and MySQL are running.');
            }
        });
    });



    /* ========================================
       7. GOOGLE BUTTON INTERACTION
    ======================================== */

    $(".google-btn").on("click", function (event) {

        event.preventDefault();


        const button = $(this);


        button.html(
            '<i class="bi bi-hourglass-split"></i> Connecting...'
        );


        setTimeout(() => {

            button.html(
                '<i class="bi bi-google"></i> Continue with Google'
            );

        }, 1500);

    });



    /* ========================================
       PAGE LOADED
    ======================================== */

    console.log(
        "RHU San Isidro Sign Up page loaded successfully."
    );

});
