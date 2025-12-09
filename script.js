/* ------------------------- BOUTON D'ACCÈS ------------------------- */
const accessScreen = document.getElementById("access-screen");
const enterBtn = document.getElementById("enter-btn");
const sideMenu = document.querySelector(".side-menu");

enterBtn.addEventListener("click", () => {
    accessScreen.style.opacity = "0";
    setTimeout(() => {
        accessScreen.style.display = "none";

        // afficher le menu après entrée
        sideMenu.style.opacity = "1";
        sideMenu.style.pointerEvents = "auto";
    }, 500);
});

/* ------------------------- OEIL QUI SUIT LA SOURIS ------------------------- */
const eye = document.querySelector('.eye');
const pupil = eye.querySelector('.pupil');

document.addEventListener('mousemove', e => {
    const rect = eye.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;

    const dx = e.clientX - cx;
    const dy = e.clientY - cy;

    const angle = Math.atan2(dy, dx);
    const dist = 15;

    const x = Math.cos(angle) * dist;
    const y = Math.sin(angle) * dist;

    pupil.style.transform = `translate(${x}px, ${y}px)`;
});

/* ------------------------- FORMULAIRE DE CONTACT ------------------------- */
const form = document.getElementById('contact-form');
const successMsg = document.getElementById('success-msg');

form.addEventListener('submit', e => {
    e.preventDefault(); // empêche le reload de la page

    const formData = new FormData(form);

    fetch('https://formspree.io/f/xgvgynkw', {
        method: 'POST',
        body: formData,
        headers: {
            'Accept': 'application/json'
        }
    }).then(response => {
        if (response.ok) {
            successMsg.style.display = 'block';
            form.reset();
        } else {
            alert("Erreur lors de l'envoi !");
        }
    }).catch(error => {
        alert("Erreur lors de l'envoi !");
        console.error(error);
    });
});
