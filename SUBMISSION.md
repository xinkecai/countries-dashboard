# SUBMISSION

## How to Run the Dashboard

### Vue.js Version
On the project root directory, run the following command to start the development server:

```bash
cd countries-dashboard
npm install
npm run dev
```

This will start the Vite development server and open the dashboard in your default web browser at `http://localhost:5173/`. You can interact with the dashboard and explore the different visualizations.

### Vanilla JavaScript Version
For vanilla-js version I built during development cycle, you can run the following command in `country-dashboard` folder to serve the files, and navigate to `http://localhost:3000/vanilla-js` in your browser:

```bash
npm install
npm run serve
```

## Documentation & Reflection

### Use of AI for Code Scaffolding
I pasted the `ASSIGNMENT.md` instructions into **Claude** and prompted to generate some general plans before working on code:
```
Help me with a high-level general plan for this homework
```
```
Give me a step-by-step instruction on how to build the project. I have Powershell on my windows and VS Code. I installed Node and npm.
```
And then followed the steps to scaffold the project and set up the development environment using CLI commands.

### Use of AI for Debugging
I encountered some issues with the sunburst chart and used **GitHub Copilot** to help me debug the code. I provided the relevant code snippets and error messages, and Copilot helped me identify the issues and suggested fixes.

For example, I had an issue with the tooltip not displaying correctly, and Copilot suggested a fix for the tooltip positioning and styling.

![alt text](image.png)

### Use of AI for Design Refinement
When I have specific problems in UI, I used **Claude** to help me refine the design with prompts and pasted screenshots. Some prompts I used include:
```
The text does not show well. Use some different colors to fit the background color, and adjust font sizes to fit into the cells, thank you!
```
```
Still not show properly when zooming in. Maybe we can use more colors when zooming in, and have better alignment to text? If too small or not easy to arrange just omit!
```
```
The long labels like "Upper Middle Income" still takes out of the box
```
### Use of AI for Documentation and Understanding Code
After finishing the project, I used **Claude** to help me write `README.md` in the root folder and each `README.md` in major subfolders, based on our long conversation about the project and the codebase. 


### Other Uses of AI
Brainstorming ideas for what kinds of charts to include in the dashboard, and evaluating the quality and correctness of data I gathered from OWID.

### Reflect on what worked well and what could be improved
The animation and interactivity of **Difference Chart** and **Stacked Bar Chart** worked well, and I am happy with the overall design of the dashboard. Also, I took the suggestions from AI to have a robust and well-structured codebase, which made it easier to maintain and extend the dashboard in the future.

However, the sunburst chart is a bit hard to read when zooming in, and I think it could be improved with better color coding and text alignment.

### Comment on your overall learning experience with D3, Bootstrap, Vue and Creating a Basic Dashboard
First, I learned how to use `Vite` to scaffold a `Vue.js` project and set up the development environment, and learned the basic structure of a Vue project. I also learned how to use `Vue Router` to create a multi-page dashboard and how to use `Bootstrap` for styling and layout.

For D3, I learned how to create complex visualizations like the sunburst chart, difference chart, treemap chart and stacked bar chart. I also learned how to use D3's data binding and transition features to create interactive and animated visualizations.