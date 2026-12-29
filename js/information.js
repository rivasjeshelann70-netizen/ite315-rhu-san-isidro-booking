$(function () {

    // jQuery interaction 1: information modal

    $('.info-btn').on('click', function () {

        $('#infoModalBody').text($(this).data('message'));

        bootstrap.Modal
            .getOrCreateInstance(
                document.getElementById('infoModal')
            )
            .show();

    });


    // jQuery interaction 2: card hover/focus animation

    $('.info-card')
        .on('mouseenter focusin', function () {

            $(this)
                .stop(true)
                .animate(
                    {
                        top: '-5px'
                    },
                    150
                )
                .css(
                    'position',
                    'relative'
                );

        })
        .on('mouseleave focusout', function () {

            $(this)
                .stop(true)
                .animate(
                    {
                        top: '0'
                    },
                    150
                );

        });


    // jQuery interaction 3: button feedback

    $('.info-btn').on('click', function () {

        $(this)
            .text('Opened')
            .delay(900)
            .queue(function (next) {

                $(this).text('Learn More');

                next();

            });

    });

});