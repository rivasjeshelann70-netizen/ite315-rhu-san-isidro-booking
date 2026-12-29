$(function () {

    // jQuery interaction 1: guide modal content

    $('.guide-btn').on('click', function () {

        $('#guideModalLabel').text($(this).data('title'));

        $('#guideModalBody').text($(this).data('content'));

        bootstrap.Modal
            .getOrCreateInstance(
                document.getElementById('guideModal')
            )
            .show();

    });


    // jQuery interaction 2: highlight resource cards

    $('.resource-card')
        .on('mouseenter focusin', function () {

            $(this)
                .stop(true)
                .animate(
                    {
                        top: '-3px'
                    },
                    120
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
                    120
                );

        });


    // jQuery interaction 3: table row feedback

    $('.immunization-card tbody tr').on('click', function () {

        $(this).toggleClass('table-active');

    });


    // Load resource guides from MySQL on the patient health resources page

    $.getJSON('../api/resources.php?t=' + Date.now(), function (response) {
        if (!response.ok) return;
        const $grid = $('.resource-grid');
        const $tipColumn = $grid.find('.tips-card').closest('.col');
        const $tips = $tipColumn.find('.tips-card');
        const resources = response.resources || [];
        $grid.empty();
        resources.forEach(function (resource) {
            const category = (resource.category || '').toLowerCase();
            const image = category.includes('nutrition') ? 'health resources.png' : category.includes('immun') ? 'health resources 1.png' : 'health resources 2.png';
            const $column = $('<div class="col"></div>');
            const $card = $('<article class="resource-card h-100"></article>');
            const $title = $('<h2></h2>').text(resource.title + ' ');
            $title.append('<i class="bi bi-chevron-right float-end"></i>');
            $('<img>').attr({src:'../assets/images/' + image,alt:resource.title}).appendTo($card);
            $card.prepend($title);
            $('<p></p>').text(resource.description).appendTo($card);
            $('<button type="button" class="btn resource-btn guide-btn">Read Guide</button>').on('click',function(){
                $('#guideModalLabel').text(resource.title);
                $('#guideModalBody').text(resource.content);
                bootstrap.Modal.getOrCreateInstance(document.getElementById('guideModal')).show();
            }).appendTo($card);
            $column.append($card);
            $grid.append($column);
        });
        $grid.append($tipColumn);
        if (response.tips && response.tips.length && $tips.length) {
            $tips.find('.tip').remove();
            response.tips.forEach(function (tip) {
                $tips.append('<div class="tip"><i class="bi bi-check"></i><div><h3>' + $('<div>').text(tip.title).html() + '</h3><p>' + $('<div>').text(tip.content).html() + '</p></div></div>');
            });
        }
        if (response.immunizations) {
            const $rows = $('.immunization-card tbody').empty();
            response.immunizations.forEach(function (vaccine) {
                const $row = $('<tr></tr>');
                $('<td></td>').text(vaccine.vaccine).appendTo($row);
                $('<td></td>').text(vaccine.recommended_week).appendTo($row);
                $('<td></td>').text(vaccine.purpose).appendTo($row);
                $rows.append($row);
            });
        }
    });

});
