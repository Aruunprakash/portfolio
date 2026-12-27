# Arun M P - Personal Portfolio

Portfolio of Arun M P, an AI/ML graduate from Kozhikode, India. It covers internships, projects with live demos, a conference paper, certifications, skills and education.

[View Portfolio Live](https://aruunprakash.netlify.app)

## Key Features

- **Ask my resume**: A small in-browser search. It ranks passages from the page by TF-IDF cosine similarity, quotes the best matches with their scores, and links to the source. No API or language model is involved.
- **Projects**: Screenshots, live demos and code for KnowlyAI, SportVision AI and AuraPredict, plus a list of smaller repositories.
- **Responsive**: Works from 320px phones to wide desktops.
- **Accessible**: Keyboard navigation, visible focus, reduced-motion support, and readable content without JavaScript.
- **Shareable**: Social preview image, structured data and a print stylesheet.

## Technology Stack

Plain HTML, CSS and JavaScript, with no framework and no build step. Hosted on Netlify.

## Project Structure

- `index.html`: All page content.
- `style.css`: Design tokens, layout, motion, responsive and print styles.
- `script.js`: Resume search, scroll effects, clock and email button.
- `assets/`: Resume PDF, portrait, project screenshots, favicon and social preview image. The public resume leaves out the phone number, so remove it again when you replace the file.

## Updating the Content

Edit the text in `index.html`. The resume search reads every element with a `data-chunk` attribute, so its answers follow the page:

- `data-chunk`: The source name shown with a result.
- `data-terms`: Extra words visitors might search for that the text doesn't use.
- `data-snippet`: The child element to quote, when the whole element would be too long.

## Local Setup

To run this project locally:

1. Clone this repository:
   ```bash
   git clone https://github.com/Aruunprakash/portfolio.git
   ```
2. Navigate to the project directory:
   ```bash
   cd portfolio
   ```
3. Open `index.html` in your preferred web browser. No local development server or build process is strictly required, though a tool like Live Server (VS Code) is recommended for a better development experience.

## Contact & Connections

I am always open to discussing new projects, creative ideas, or opportunities to be part of your visions.

- **GitHub**: [Aruunprakash](https://github.com/Aruunprakash)
- **Portfolio**: [portfolio](https://aruunprakash.netlify.app)

## Support

If you found this portfolio inspiring or helpful, please consider giving the repository a star.
