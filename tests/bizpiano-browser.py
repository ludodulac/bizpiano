"""Chiffrer et vérifier les parcours d'interface sans comptes ni données réelles.

Démarrer un serveur statique à la racine du dépôt. Puis :
  BIZPIANO_CHROMIUM=/chemin/chromium python tests/bizpiano-browser.py http://127.0.0.1:8751/espace/
"""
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
    seed = {"tasks": [{"id":"t1","title":"Ancienne tâche démo","done":True,"priority":"Aujourd’hui","detail":"test"}],
            "leads":[{"id":"l1","alias":"Pseudonyme démo","stage":"Appel réservé","note":"Note fictive"}],
            "history":[{"at":"2026-12-01T10:00:00Z","message":"Démo"}]}
    with sync_playwright() as p, tempfile.TemporaryDirectory() as temp:
        browser = p.chromium.launch(executable_path=os.environ.get("BIZPIANO_CHROMIUM"),
                                    args=["--no-sandbox", "--disable-dev-shm-usage"])
        for width,height in ((320,620),(393,740),(1280,790)):
            phone=width<500
            ctx=browser.new_context(viewport={"width":width,"height":height},is_mobile=phone,
                                    has_touch=phone,device_scale_factor=1,locale="fr-FR",
                                    permissions=["clipboard-read","clipboard-write"],accept_downloads=True)
            ctx.add_init_script(f"""if(!localStorage.getItem('bizpiano-crm-v1')) {{
                localStorage.setItem('bizpiano-crm-v1', {json.dumps(json.dumps(seed,ensure_ascii=False))});
                localStorage.setItem('bizpiano_notes','Note héritée de test');
            }}""")
            page=ctx.new_page()
            errors=[]
            unexpected=[]
            page.on("pageerror", lambda e: errors.append(str(e)))
            page.on("request", lambda r: unexpected.append(r.url) if not r.url.startswith(expected_origin+"/") and
                    not r.url.startswith(("data:","blob:")) else None)
            start=time.monotonic()
            page.goto(url,wait_until="domcontentloaded")
            expect(page.get_by_role("button",name="Commencer cette campagne")).to_be_visible(timeout=5000)
            elapsed=time.monotonic()-start
            assert elapsed<10,elapsed
            assert page.locator(".hero .primary").bounding_box()["y"] < height-95
            expect(page.get_by_role("navigation").get_by_role("link")).to_have_count(4)
            assert page.evaluate("document.documentElement.scrollWidth===window.innerWidth")
            page.get_by_role("button",name="Commencer cette campagne").click()
            expect(page.locator(".mission-card h2")).to_contain_text("Réponds aux messages Instagram")
            expect(page.get_by_role("link",name="Messages Instagram")).to_be_visible()
            page.get_by_role("checkbox",name="Journée difficile").check()
            page.get_by_role("button",name="Copier le texte",exact=True).click()
            copied=page.evaluate("navigator.clipboard.readText()")
            assert copied.strip() and len(copied)>30
            page.get_by_role("button",name="Valider et passer à la suivante").click()
            expect(page.locator(".mission-card h2")).to_contain_text("Pose une seule question")
            expect(page.get_by_text("1 / 2 faites")).to_be_visible()
            page.reload()
            expect(page.get_by_text("1 / 2 faites")).to_be_visible()
            expect(page.get_by_role("checkbox",name="Journée difficile")).to_be_checked()
            page.get_by_role("checkbox",name="Journée difficile").uncheck()
            page.get_by_role("button",name="Publie le Reel avec le mot",exact=False).click()
            reel=page.locator(".mission-content").nth(0)
            story=page.locator(".mission-content").nth(1)
            for label in ("Accroche","Développement","Démonstration","Description","Appel à l’action"):
                expect(reel.get_by_role("heading",name=label,exact=True)).to_be_visible()
            expect(story.get_by_text("Story · v1 · brouillon")).to_be_visible()
            expect(reel.locator(".script").nth(2)).not_to_be_empty()
            if os.environ.get("BIZPIANO_SCREENSHOTS"):
                page.screenshot(path=f"/tmp/bizpiano-mission-{width}.png",full_page=True)
            reel.locator("summary",has_text="Versions et édition").click()
            reel.locator("textarea[name=hook]").fill("Accroche fictive qui remplace seulement le brouillon local")
            reel.get_by_role("button",name="Enregistrer une nouvelle version").click()
            expect(reel.get_by_text("Reel · v2 · brouillon")).to_be_visible()
            reel.get_by_label("Historique des versions").select_option("1")
            expect(reel.get_by_text("Reel · v1 · brouillon")).to_be_visible()
            expect(reel.get_by_text("Accroche fictive qui remplace seulement",exact=False)).not_to_be_visible()
            reel.get_by_label("Historique des versions").select_option("2")
            reel.locator("summary",has_text="Versions et édition").click()
            reel.get_by_label("Statut du contenu").select_option("à valider")
            expect(reel.get_by_text("Reel · v2 · à valider")).to_be_visible()
            page.reload()
            page.get_by_role("button",name="Publie le Reel avec le mot",exact=False).click()
            expect(reel.get_by_text("Reel · v2 · à valider")).to_be_visible()
            page.get_by_role("navigation").get_by_role("link",name="Parcours").click()
            page.get_by_role("button",name="15",exact=True).click()
            expect(page.get_by_role("heading",name="Jour 15")).to_be_visible()
            assert page.url.endswith("#jour-15")
            page.reload()
            expect(page.get_by_role("heading",name="Jour 15")).to_be_visible()
            page.get_by_role("button",name="Ouvrir la mission").click()
            expect(page.get_by_text("Jour futur : les contenus",exact=False)).to_be_visible()
            expect(page.get_by_role("button",name="Valider et passer à la suivante")).to_have_count(0)
            page.get_by_role("link",name="Revenir à aujourd’hui").click()
            expect(page.get_by_role("heading",name="Aujourd’hui")).to_be_visible()
            page.get_by_role("navigation").get_by_role("link",name="Prospects").click()
            expect(page.get_by_text("Pseudonyme démo")).to_be_visible()
            page.get_by_role("button",name="Nouvelle conversation").click()
            page.get_by_label("Repère privé").fill("Autre contact fictif")
            page.get_by_label("Étape").select_option("Qualifié")
            page.get_by_label("Prochaine action").fill("Revenir si souhaité")
            page.get_by_label("Présentation à 497 € envoyée").check()
            page.get_by_role("button",name="Enregistrer la fiche").click()
            page.reload()
            expect(page.get_by_text("Autre contact fictif",exact=True)).to_be_visible()
            page.get_by_role("navigation").get_by_role("link",name="Résultats").click()
            page.get_by_label("Conversations",exact=True).fill("4")
            page.get_by_label("Note privée du bilan").fill("Clé fictive non exportée")
            page.get_by_role("button",name="Copier le bilan IA").click()
            copied=page.evaluate("navigator.clipboard.readText()")
            assert json.loads(copied)["conversations"]==4 and "fictive" not in copied and "contact" not in copied
            page.locator("summary",has_text="Sauvegarde et données précédentes").click()
            expect(page.get_by_text("Ancienne tâche démo",exact=False)).to_be_visible()
            with page.expect_download() as e:
                page.get_by_role("button",name="Télécharger ma sauvegarde").click()
            path=Path(temp)/f"backup-{width}.json";e.value.save_as(path)
            backup=json.loads(path.read_text())
            assert backup["version"]==2
            assert backup["state"]["editorial"]["piano3d-j01-reel"]["versions"][-1]["status"]=="à valider"
            assert backup["state"]["legacy"]["notes"]=="Note héritée de test"
            page.get_by_label("Conversations",exact=True).fill("8")
            page.get_by_role("button",name="Copier le bilan IA").click()
            page.once("dialog",lambda d:d.accept())
            page.locator("#restore-file").set_input_files(path)
            expect(page.get_by_role("status")).to_have_text("Sauvegarde restaurée.")
            expect(page.get_by_label("Conversations",exact=True)).to_have_value("4")
            page.get_by_role("navigation").get_by_role("link",name="Parcours").click()
            page.locator("summary",has_text="Ajouter une campagne").click()
            c=json.loads(expected.read_text())
            c.update(id="essai-2",title="Deuxième campagne fictive")
            path=Path(temp)/f"campaign-{width}.json";path.write_text(json.dumps(c))
            page.locator("#campaign-file").set_input_files(path)
            expect(page.locator("#choose-campaign")).to_have_value("essai-2")
            expect(page.locator("#choose-campaign option")).to_have_count(2)
            page.get_by_role("navigation").get_by_role("link",name="Prospects").click()
            expect(page.get_by_text("Autre contact fictif",exact=True)).to_be_visible()
            assert not errors,errors
            assert not unexpected,unexpected
            print(f"{width}×{height}: premier bouton prêt en {elapsed:.2f} s ; parcours complet OK")
            if os.environ.get("BIZPIANO_SCREENSHOTS"):
                page.get_by_role("navigation").get_by_role("link",name="Aujourd’hui").click()
                expect(page.get_by_role("heading",name="Aujourd’hui")).to_be_visible()
                page.screenshot(path=f"/tmp/bizpiano-{width}.png",full_page=False)
            ctx.close()
        browser.close()


if __name__=="__main__":
    test(sys.argv[1])
