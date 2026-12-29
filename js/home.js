$(function () {

    // 1. Smooth anchor scrolling
    $('a[href^="#"]').on('click', function (e) {

        const target = $(this.getAttribute('href'));

        if (target.length) {
            e.preventDefault();

            $('html, body').animate({
                scrollTop: target.offset().top - 70
            }, 650);
        }

    });

    // 2. Back-to-top show/hide + smooth scroll
    $(window).on('scroll', function () {

        if ($(this).scrollTop() > 250) {
            $('#backToTop').stop(true, true).fadeIn(180);
        } else {
            $('#backToTop').stop(true, true).fadeOut(180);
        }

    });

    $('#backToTop').on('click', function () {

        $('html, body').animate({
            scrollTop: 0
        }, 650);

    });

    // 3. Interactive service cards
    $('.service-card').on('click keypress', function (e) {

        if (
            e.type === 'click' ||
            e.key === 'Enter' ||
            e.key === ' '
        ) {
            e.preventDefault();

            $('.service-card').removeClass('selected');

            $(this).addClass('selected');
        }

    }).attr('tabindex', '0');

    // 4. Small header shadow when scrolling
    $(window).on('scroll', function () {

        $('.site-header').toggleClass(
            'shadow-sm',
            $(this).scrollTop() > 20
        );

    });

});
