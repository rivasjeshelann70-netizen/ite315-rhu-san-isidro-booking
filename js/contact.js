$(function () {

    function validate() {

        let valid = true;

        const name = $.trim($('#fullName').val());
        const email = $.trim($('#email').val());
        const subject = $('#subject').val();
        const message = $.trim($('#message').val());

        $('.error').text('');

        if (!name) {
            $('#nameError').text('Full name is required.');
            valid = false;
        }

        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            $('#emailError').text('Enter a valid email address.');
            valid = false;
        }

        if (!subject) {
            $('#subjectError').text('Please select a subject.');
            valid = false;
        }

        if (message.length < 10) {
            $('#messageError').text('Message must be at least 10 characters.');
            valid = false;
        }

        return valid;

    }


    // jQuery interaction 1: live validation

    $('#contactForm input,#contactForm select,#contactForm textarea')
        .on('input change', validate);


    // jQuery interaction 2: submit validation + success message

    $('#contactForm').on('submit', function (e) {

        e.preventDefault();

        if (!validate()) {
            return;
        }

        $.ajax({
            url: '../api/contact.php',
            type: 'POST',
            data: {
                fullName: $('#fullName').val().trim(),
                email: $('#email').val().trim(),
                phone: $('#phone').val().trim(),
                subject: $('#subject').val(),
                message: $('#message').val().trim()
            },
            dataType: 'json',
            success: function (response) {
                if (response.ok) {
                    alert(response.message || 'Message sent successfully.');
                    $('#contactForm')[0].reset();
                } else {
                    alert(response.message || 'Unable to send message.');
                }
            },
            error: function () {
                alert('Unable to connect to the contact service.');
            }
        });

    });


    // jQuery interaction 3: back to top

    $(window).on('scroll', function () {

        $(window).scrollTop() > 250
            ? $('#backToTop').fadeIn(150)
            : $('#backToTop').fadeOut(150);

    });


    $('#backToTop').on('click', function () {

        $('html,body').animate(
            {
                scrollTop: 0
            },
            600
        );

    });

});