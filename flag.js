javascript:(function () {
    'use strict';

    const STORAGE_KEY = 'FlagLogShinko_DE';

    // Nur auf Flaggen-Log laufen
    if (window.location.href.indexOf('screen=flags&mode=log') < 0) {
        window.location.assign(game_data.link_base_pure + 'flags&mode=log&page=1');
        return;
    }

    // Deutsche Bezeichnungen
    const TEXT = {
        nobleProduced: 'Adelsgeschlecht produziert',
        categories: {
            'Rohstoffproduktion': 'Rohstoffproduktion',
            'Rekrutierungsgeschwindigkeit': 'Rekrutierungsgeschwindigkeit',
            'Angriffsstärke': 'Angriffsstärke',
            'Verteidigungsstärke': 'Verteidigungsstärke',
            'Glück': 'Glück',
            'Bevölkerungskapazität': 'Bevölkerungskapazität',
            'Geringere Münzkosten': 'Geringere Münzkosten',
            'Tragkraft': 'Tragkraft',
            // Falls auf manchen Welten anders benannt
            'Reduzierte Paketkosten': 'Geringere Münzkosten'
        }
    };

    let skip = false;
    let lastDate = '';
    let lastChange = '';

    let flagPerType = {
        'Rohstoffproduktion': 0,
        'Rekrutierungsgeschwindigkeit': 0,
        'Angriffsstärke': 0,
        'Verteidigungsstärke': 0,
        'Glück': 0,
        'Bevölkerungskapazität': 0,
        'Geringere Münzkosten': 0,
        'Tragkraft': 0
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

    function normalizeText(str) {
        return (str || '')
            .replace(/\s+/g, ' ')
            .replace(/\u00A0/g, ' ')
            .trim();
    }

    function getCategoryKey(text) {
        const clean = normalizeText(text);

        if (TEXT.categories[clean]) {
            return TEXT.categories[clean];
        }

        // Robuste Fallbacks
        if (/rohstoff/i.test(clean)) return 'Rohstoffproduktion';
        if (/rekrut/i.test(clean)) return 'Rekrutierungsgeschwindigkeit';
        if (/angriff/i.test(clean)) return 'Angriffsstärke';
        if (/verteidig/i.test(clean)) return 'Verteidigungsstärke';
        if (/glück/i.test(clean)) return 'Glück';
        if (/bevölkerung/i.test(clean)) return 'Bevölkerungskapazität';
        if (/münz/i.test(clean)) return 'Geringere Münzkosten';
        if (/tragkraft/i.test(clean)) return 'Tragkraft';
        if (/paketkosten/i.test(clean)) return 'Geringere Münzkosten';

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

    // Fortschrittsbalken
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

            const tempRows = $(data).find('table.vis > tbody > tr');

            if (!tempRows || tempRows.length < 3) {
                console.log('Keine verwertbaren Zeilen auf Seite ' + (i + 1));
                return;
            }

            if (i === 0) {
                lastDate = normalizeText(tempRows[2]?.children?.[0]?.innerText);
                lastChange = normalizeText(tempRows[2]?.children?.[1]?.innerText);
            }

            for (let j = 2; j < tempRows.length; j++) {
                const row = tempRows[j];
                const cells = row.children;
                if (!cells || cells.length < 5) continue;

                const rowDate = normalizeText(cells[0].innerText);
                const rowChange = normalizeText(cells[1].innerText);
                const rowDescription = normalizeText(cells[4].innerText);

                if (rowDate === stopDate && rowChange === stopChange) {
                    console.log('Vorherigen letzten Eintrag erreicht');
                    skip = true;
                    break;
                }

                if (rowDescription.indexOf(TEXT.nobleProduced) > -1) {
                    console.log('Graue Flagge gefunden');

                    const category = getCategoryKey(rowChange);

                    if (category) {
                        flagPerType[category] += 1;
                    } else {
                        console.log('Unbekannter Flaggen-Typ:', rowChange);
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
                'Rekrutierungsgeschwindigkeit',
                'Angriffsstärke',
                'Verteidigungsstärke',
                'Glück',
                'Bevölkerungskapazität',
                'Geringere Münzkosten',
                'Tragkraft'
            ];

            let html = '';
            orderedKeys.forEach((key, index) => {
                html += `
                    <tr>
                        <td>
                            <img src="/graphic/flags/medium/${index + 1}_1.png" title="${key}">
                        </td>
                        <td>${flagPerType[key] || 0}</td>
                    </tr>
                `;
            });

            Dialog.show(
                'Flaggen-Log',
                `
                <div style="width:100%;">
                    <table class="vis" width="100%">
                        <tr>
                            <th>Flagge</th>
                            <th>Anzahl grauer Flaggen</th>
                        </tr>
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
