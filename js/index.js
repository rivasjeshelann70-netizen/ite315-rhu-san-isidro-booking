/* ============================================
   RHU SAN ISIDRO
   PREGNANT HEALTHCARE BOOKING
   jQuery INTERACTIVITY
============================================ */

$(document).ready(function () {


    /* ========================================
       1. SHOW / HIDE FEATURES
    ======================================== */

    $("#toggleFeatures").on("click", function () {

        $("#featureCards").slideToggle(500);

        const button = $(this);

        if (button.hasClass("features-hidden")) {

            button
                .removeClass("features-hidden")
                .html('<i class="bi bi-eye"></i> Hide Features');

        } else {

            button
                .addClass("features-hidden")
                .html('<i class="bi bi-eye-slash"></i> Show Features');

        }

    });


    /* ========================================
       2. FEATURE CARD MODAL
    ======================================== */

    $(".card-details").on("click", function () {

        const card = $(this).closest(".feature-card");

        const title = card.attr("data-title");

        const description = card.attr("data-description");


        $("#featureModalLabel").text(title);

        $("#modalDescription").text(description);

    });


    /* ========================================
       3. BACK TO TOP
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
       4. LOGIN BUTTON INTERACTION
    ======================================== */

    $("#loginBtn").on("mouseenter", function () {

        $(this).find("i").addClass("bi-arrow-right");

    });


    $("#loginBtn").on("mouseleave", function () {

        $(this).find("i").removeClass("bi-arrow-right");

    });


    /* ========================================
       5. SIGN-IN BUTTON INTERACTION
    ======================================== */

    $("#signInBtn").on("mouseenter", function () {

        $(this).find("i").addClass("bi-check-circle");

    });


    $("#signInBtn").on("mouseleave", function () {

        $(this).find("i").removeClass("bi-check-circle");

    });


    /* ========================================
       6. FEATURE CARD CLICK EFFECT
    ======================================== */

    $(".feature-card").on("click", function () {

        $(".feature-card").removeClass("selected");

        $(this).addClass("selected");

    });


    /* ========================================
       7. KEYBOARD ACCESSIBILITY
    ======================================== */

    $(".feature-card").on("keydown", function (event) {

        if (event.key === "Enter") {

            $(this).find(".card-details").trigger("click");

        }

    });


    /* ========================================
       PAGE LOADED
    ======================================== */

    console.log(
        "RHU San Isidro Pregnancy Healthcare loaded successfully."
    );

});