javascript:(function () {
    'use strict';

    const STORAGE_KEY = 'FlagLogShinko_DE';

    if (window.location.href.indexOf('screen=flags&mode=log') < 0) {
        window.location.assign(game_data.link_base_pure + 'flags&mode=log&page=1');
        return;
    }

    let skip = false;
    let lastDate = '';
    let lastChange = '';

    let flagPerType = {
        'Rohstoffproduktion': 0,
        'Rekrutierungs-Geschwindigkeit': 0,
        'Angriffsstärke': 0,
        'Verteidigungsstärke': 0,
        'Glück': 0,
        'Bevölkerungskapazität': 0,
        'Reduzierte Münzkosten': 0,
        'Beutekapazität': 0
    };

    let stopDate = '';
    let stopChange = '';

    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
        try {
            const temp = JSON.parse(saved);
            console.log('Lade vorherige Daten');
            if (temp.flagPerType) flagPerType = temp.flagPerType;
            stopDate = temp.lastDate || '';
            stopChange = temp.lastChange || '';
        } catch (e) {
            console.error('Fehler beim Laden aus localStorage:', e);
        }
    }

    function norm(str) {
        return (str || '').replace(/\s+/g, ' ').replace(/\u00A0/g, ' ').trim();
    }

    function getTypeKey(text) {
        const t = norm(text);

        if (t === 'Rohstoffproduktion') return 'Rohstoffproduktion';
        if (t === 'Rekrutierungs-Geschwindigkeit') return 'Rekrutierungs-Geschwindigkeit';
        if (t === 'Angriffsstärke') return 'Angriffsstärke';
        if (t === 'Verteidigungsstärke') return 'Verteidigungsstärke';
        if (t === 'Glück') return 'Glück';
        if (t === 'Bevölkerungskapazität') return 'Bevölkerungskapazität';
        if (t === 'Reduzierte Münzkosten') return 'Reduzierte Münzkosten';
        if (t === 'Beutekapazität') return 'Beutekapazität';

        return null;
    }

    function getTotalPages() {
        const pageLinks = $('.paged-nav-item');
        if (!pageLinks.length) return 1;

        let maxPage = 1;
        pageLinks.each(function () {
            const href = this.href || '';
            const match = href.match(/page=(\d+)/);
            if (match) {
                const page = parseInt(match[1], 10);
                if (!isNaN(page) && page > maxPage) maxPage = page;
            }
        });

        return maxPage;
    }

    const totalPages = getTotalPages();
    const urls = [];
    for (let page = 1; page <= totalPages; page++) {
        urls.push(game_data.link_base_pure + 'flags&mode=log&page=' + page);
    }

    let width = 0;
    if ($('#contentContainer')[0]) {
        width = $('#contentContainer')[0].clientWidth;
        $('#contentContainer').eq(0).prepend(`
            <div id="progressbar" class="progress-bar progress-bar-alive" style="margin-bottom:8px;">
                <span id="count" class="label">0 / ${urls.length}</span>
                <div id="progress" style="width:0%;">
                    <span id="count2" class="label" style="width:${width}px;">0 / ${urls.length}</span>
                </div>
            </div>
        `);
    } else if ($('#mobileHeader')[0]) {
        width = $('#mobileHeader')[0].clientWidth;
        $('#mobileHeader').eq(0).prepend(`
            <div id="progressbar" class="progress-bar progress-bar-alive" style="margin-bottom:8px;">
                <span id="count" class="label">0 / ${urls.length}</span>
                <div id="progress" style="width:0%;">
                    <span id="count2" class="label" style="width:${width}px;">0 / ${urls.length}</span>
                </div>
            </div>
        `);
    }

    $.getAll = function (urls, onLoad, onDone, onError) {
        let numDone = 0;
        let lastRequestTime = 0;
        const minWaitTime = 200;

        function loadNext() {
            if (numDone >= urls.length || skip) {
                onDone();
                return;
            }

            const now = Date.now();
            const timeElapsed = now - lastRequestTime;

            if (timeElapsed < minWaitTime) {
                setTimeout(loadNext, minWaitTime - timeElapsed);
                return;
            }

            $('#progress').css('width', `${((numDone + 1) / urls.length) * 100}%`);
            $('#count').text(`${numDone + 1} / ${urls.length}`);
            $('#count2').text(`${numDone + 1} / ${urls.length}`);

            lastRequestTime = now;

            $.get(urls[numDone])
                .done((data) => {
                    try {
                        onLoad(numDone, data);
                        numDone++;
                        loadNext();
                    } catch (e) {
                        onError(e);
                    }
                })
                .fail((xhr) => {
                    onError(xhr);
                });
        }

        loadNext();
    };

    $.getAll(
        urls,
        (i, data) => {
            console.log('Lese Seite ' + (i + 1));

            const tempRows = $(data).find('.logs_container table.vis tr');

            if (!tempRows || tempRows.length < 2) return;

            let firstDataRowFound = false;

            for (let j = 0; j < tempRows.length; j++) {
                const row = tempRows[j];
                const cells = row.children;

                if (!cells || cells.length < 6) continue;

                const rowDate = norm(cells[0].innerText);
                const rowChange = norm(cells[1].innerText);
                const rowReason = norm(cells[5].innerText);

                if (!firstDataRowFound && i === 0) {
                    lastDate = rowDate;
                    lastChange = rowChange;
                    firstDataRowFound = true;
                }

                if (rowDate === stopDate && rowChange === stopChange) {
                    console.log('Vorherigen letzten Eintrag erreicht');
                    skip = true;
                    break;
                }

                if (rowReason.indexOf('Adelsgeschlecht erzeugt') > -1) {
                    const typeKey = getTypeKey(rowChange);

                    if (typeKey) {
                        flagPerType[typeKey] += 1;
                    } else {
                        console.log('Unbekannter Typ:', rowChange);
                    }
                }
            }
        },
        () => {
            const storeData = {
                flagPerType,
                lastChange,
                lastDate
            };

            localStorage.setItem(STORAGE_KEY, JSON.stringify(storeData));
            $('#progressbar').remove();

            const orderedKeys = [
                'Rohstoffproduktion',
                'Rekrutierungs-Geschwindigkeit',
                'Angriffsstärke',
                'Verteidigungsstärke',
                'Glück',
                'Bevölkerungskapazität',
                'Reduzierte Münzkosten',
                'Beutekapazität'
            ];

            let html = `
                <tr>
                    <th>Flagge</th>
                    <th>Anzahl</th>
                </tr>
            `;

            orderedKeys.forEach((key, index) => {
                html += `
                    <tr>
                        <td><img src="/graphic/flags/medium/${index + 1}_1.png" title="${key}"> ${key}</td>
                        <td>${flagPerType[key] || 0}</td>
                    </tr>
                `;
            });

            Dialog.show(
                'Flaggen-Log',
                `
                <div style="width:100%;">
                    <table class="vis" width="100%">
                        ${html}
                    </table>
                </div>
                `
            );

            console.table(flagPerType);
        },
        (error) => {
            $('#progressbar').remove();
            console.error('Fehler:', error);
        }
    );
})();
