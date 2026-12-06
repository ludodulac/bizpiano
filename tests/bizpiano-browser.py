"""Smaller Android and desktop end-to-end checks with fictitious data only."""
import json
import os
from pathlib import Path
import tempfile
import time
from urllib.parse import urlsplit
import sys
from playwright.sync_api import sync_playwright, expect


def test(url):
    expected_origin = "{0.scheme}://{0.netloc}".format(urlsplit(url))
    expected = Path(__file__).parent.parent / "espace/campaigns/campagne-01.json"
    seed = {"tasks":[{"id":"t1","title":"Ancienne tâche démo","done":True,"priority":"Aujourd’hui","detail":"test"}],
            "leads":[{"id":"l1","alias":"Pseudonyme démo","stage":"Appel réservé","note":"Note fictive"}],
            "history":[{"at":"2026-12-01T10:00:00Z","message":"Démo"}]}
    now="2026-12-06"
    with sync_playwright() as p, tempfile.TemporaryDirectory() as temp:
        browser=p.chromium.launch(executable_path=os.environ.get("BIZPIANO_CHROMIUM"),
                                  args=["--no-sandbox","--disable-dev-shm-usage"])
        for width,height in ((320,620),(393,740),(1280,790)):
            phone=width<500
            ctx=browser.new_context(viewport={"width":width,"height":height},is_mobile=phone,
                                    has_touch=phone,device_scale_factor=1,locale="fr-FR",timezone_id="Europe/Paris",
                                    permissions=["clipboard-read","clipboard-write"],accept_downloads=True)
            ctx.add_init_script(f"""if(!localStorage.getItem('bizpiano-crm-v1')) {{
                localStorage.setItem('bizpiano-crm-v1', {json.dumps(json.dumps(seed,ensure_ascii=False))});
                localStorage.setItem('bizpiano_notes','Note héritée de test');
            }}""")
            errors=[]
            unexpected=[]
            def configure(page):
                page.clock.set_fixed_time(now+"T12:00:00+01:00")
                page.on("pageerror",lambda e: errors.append(str(e)))
                page.on("request",lambda r: unexpected.append(r.url) if not r.url.startswith(expected_origin+"/") and
                        not r.url.startswith(("data:","blob:")) else None)
            page=ctx.new_page()
            page.set_default_timeout(5000)
            configure(page)
            start=time.monotonic()
            page.goto(url,wait_until="domcontentloaded")
            expect(page.get_by_role("button",name="Répondre aux DM")).to_be_visible(timeout=5000)
            elapsed=time.monotonic()-start
            assert elapsed<10,elapsed
            nav=page.get_by_role("navigation")
            expect(nav.get_by_role("link")).to_have_count(4)
            expect(page.locator(".task-line")).to_have_count(6)
            assert page.evaluate("document.documentElement.scrollWidth===window.innerWidth")
            assert page.get_by_role("button",name="Story · Jeu sans partition").bounding_box()["y"]+44 < nav.bounding_box()["y"]
            if os.environ.get("BIZPIANO_SCREENSHOTS"):
                page.screenshot(path=f"/tmp/bp2-today-{width}.png")
            page.get_by_role("button",name="Répondre aux DM").click()
            expect(page.get_by_role("link",name="Messages Instagram")).to_be_visible()
            expect(page.get_by_text("Maximum : 3 personnes")).to_be_visible()
            page.get_by_role("button",name="Copier le message").click()
            assert "Merci" in page.evaluate("navigator.clipboard.readText()")
            page.get_by_role("button",name="Rien à traiter").click()
            expect(page.get_by_role("heading",name="Accueillir les abonnés")).to_be_visible()
            expect(page.get_by_text("même sans commentaire",exact=False)).to_be_visible()
            page.get_by_role("button",name="Reporter").click()
            expect(page.get_by_role("heading",name="Commentaires et sondages")).to_be_visible()
            page.get_by_role("button",name="Passer",exact=True).click()
            expect(page.get_by_role("heading",name="Suivi promis")).to_be_visible()
            page.get_by_role("button",name="Fait",exact=True).click()
            expect(page.get_by_role("heading",name="Reel · Jeu sans partition")).to_be_visible()
            expect(page.get_by_role("heading",name="Démonstration",exact=True)).to_be_visible()
            expect(page.get_by_role("heading",name="Description",exact=True)).to_be_visible()
            page.get_by_role("button",name="Démo",exact=True).click()
            assert page.get_by_role("button",name="Fait",exact=True).bounding_box()["y"] < nav.bounding_box()["y"]
            if os.environ.get("BIZPIANO_SCREENSHOTS"):
                page.screenshot(path=f"/tmp/bp2-reel-{width}.png")
            page.get_by_role("button",name="Modifier",exact=True).click()
            page.locator("textarea[name=hook]").fill("Accroche v2 fictive")
            page.get_by_role("button",name="Enregistrer une nouvelle version").click()
            expect(page.get_by_text("Reel · v2 · brouillon")).to_be_visible()
            page.get_by_label("Historique des versions").select_option("1")
            expect(page.get_by_text("Reel · v1 · brouillon")).to_be_visible()
            expect(page.get_by_text("Accroche v2 fictive")).to_have_count(0)
            page.close()
            page=ctx.new_page()
            page.set_default_timeout(5000)
            configure(page)
            page.goto(url)
            expect(page.get_by_role("button",name="Répondre aux DM Rien à traiter")).to_be_visible()
            expect(page.get_by_role("button",name="Accueillir les abonnés Reporté")).to_be_visible()
            expect(page.get_by_role("button",name="Commentaires et sondages Passé")).to_be_visible()
            expect(page.get_by_text("3/6 traitées")).to_be_visible()
            page.get_by_role("button",name="Reel · Jeu sans partition").click()
            expect(page.get_by_text("Reel · v2 · brouillon")).to_be_visible()
            nav=page.get_by_role("navigation")
            nav.get_by_role("link",name="Parcours").click()
            page.get_by_role("button",name="Jour 15",exact=False).click()
            page.get_by_role("link",name="Reel",exact=True).click()
            expect(page.get_by_role("heading",name="Reel · Bilan de campagne")).to_be_visible()
            expect(page.get_by_text("En préparation",exact=False)).to_be_visible()
            assert page.get_by_role("group",name="Valider la mission").count()==0
            assert page.url.endswith("#jour-15-reel")
            page.reload()
            expect(page.get_by_role("heading",name="Reel · Bilan de campagne")).to_be_visible()
            nav.get_by_role("link",name="Parcours").click()
            page.get_by_role("button",name="Jour 15",exact=False).click()
            page.get_by_role("link",name="Stories",exact=True).click()
            expect(page.get_by_role("heading",name="Story · Bilan de campagne")).to_be_visible()
            expect(page.get_by_text("Story · v1 · brouillon")).to_be_visible()
            nav.get_by_role("link",name="Parcours").click()
            page.locator("summary",has_text="Choisir la date de démarrage").click()
            page.get_by_label("Date de démarrage",exact=True).fill("2026-12-07")
            page.get_by_role("button",name="Enregistrer la date").click()
            nav.get_by_role("link",name="Aujourd’hui").click()
            page.get_by_role("button",name="Répondre aux DM",exact=False).click()
            expect(page.get_by_text("En préparation",exact=False)).to_be_visible()
            nav.get_by_role("link",name="Prospects").click()
            expect(page.get_by_role("button",name="Pseudonyme démo",exact=False)).to_be_visible()
            expect(page.locator("#lead-form")).to_have_count(0)
            page.get_by_role("button",name="Ajouter",exact=False).click()
            page.get_by_label("Surnom").fill("Autre contact fictif")
            page.get_by_label("Statut",exact=True).select_option("Qualifié")
            page.get_by_label("Prochaine action").fill("Revenir si souhaité")
            page.get_by_label("Relance le").fill(now)
            page.locator("summary",has_text="Chiffres confirmés").click()
            page.get_by_label("Conversation engagée").check()
            expect(page.get_by_label("Prospect qualifié")).to_be_checked()
            page.get_by_label("Appel réservé").check()
            page.get_by_role("button",name="Enregistrer les chiffres").click()
            expect(page.get_by_role("button",name="Autre contact fictif À contacter",exact=False)).to_be_visible()
            assert page.locator(".lead-line").first.inner_text().startswith("Autre contact")
            page.get_by_role("button",name="Autre contact fictif",exact=False).click()
            expect(page.get_by_role("button",name="Copier le message")).to_be_visible()
            expect(page.get_by_label("Prochaine action")).to_have_value("Revenir si souhaité")
            nav.get_by_role("link",name="Résultats").click()
            expect(page.locator(".metric-tile")).to_have_count(6)
            expect(page.locator(".metric-tile",has_text="Appels réservés").locator("strong")).to_have_text("1")
            expect(page.locator(".metric-tile",has_text="Appels réalisés").locator("strong")).to_have_text("0")
            page.get_by_role("button",name="Copier le bilan IA").click()
            count=json.loads(page.evaluate("navigator.clipboard.readText()"))
            assert count["recorded"]["conversations"]==1 and count["recorded"]["booked"]==1
            assert "fictif" not in json.dumps(count)
            page.locator("summary",has_text="Sauvegarde JSON").click()
            with page.expect_download() as e:
                page.get_by_role("button",name="Télécharger ma sauvegarde").click()
            path=Path(temp)/f"backup-{width}.json";e.value.save_as(path)
            backup=json.loads(path.read_text())
            assert backup["version"]==2
            assert backup["state"]["legacy"]["notes"]=="Note héritée de test"
            assert backup["state"]["editorial"]["piano3d-j01-reel"]["versions"][-1]["version"]==2
            page.once("dialog",lambda d:d.accept())
            page.locator("#restore-file").set_input_files(path)
            expect(page.get_by_role("status")).to_have_text("Sauvegarde restaurée.")
            nav.get_by_role("link",name="Parcours").click()
            page.locator("summary",has_text="Ajouter une campagne").click()
            c=json.loads(expected.read_text())
            c.update(id="essai-2",title="Deuxième campagne fictive")
            path=Path(temp)/f"campaign-{width}.json";path.write_text(json.dumps(c))
            page.locator("#campaign-file").set_input_files(path)
            expect(page.locator("#choose-campaign")).to_have_value("essai-2")
            expect(page.locator("#choose-campaign option")).to_have_count(2)
            nav.get_by_role("link",name="Résultats").click()
            expect(page.locator(".metric-tile",has_text="Appels réservés").locator("strong")).to_have_text("0")
            assert not errors,errors
            assert not unexpected,unexpected
            print(f"{width}×{height}: premier bouton prêt en {elapsed:.2f} s ; parcours complet OK")
            ctx.close()
        browser.close()


if __name__=="__main__":
    test(sys.argv[1])
