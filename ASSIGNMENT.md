# DSCI 554 Assignment: Countries Dashboard with Framework and D3 Charts

## Description

### Objective

In this assignment, you will implement a dashboard to compare countries. You will use Vue, Bootstrap, and D3 to implement a set of complex charts. You can use data on countries of your choice. You will use generative AI tools to assist you with the implementation.

Install JavaScript dependencies using a package manager (e.g., npm or yarn). **Using a CDN to include packages is not allowed; all dependencies must be installed locally.**

## Country Dashboard

Follow these guidelines to develop the dashboard:

### 1. Data Collection
   - Select data as needed.
   - Download or fetch the necessary datasets
   - Format the data as appropriate for the charts

### 2. Vue App Implementation
   - Initialize the dashboard using the Vue framework
   - Implement controls using Bootstrap 
   - Create the pages and add routes for each page
   - Use Bootstrap to style and format the pages
  
### 3. Charts Implementation
   - Create JSON or CSV files for the charts and store them in the app
   - It is recommended that you first create all the charts in vanilla JavaScript (e.g., in a folder separate from the framework app) that you can test in a development environment - you can commit and document these files, and we will take that into account when grading.
   - Create components for the charts **using the Vue Composition API**. For example, the `MyChordDiagram` component will be used as `<MyChordDiagram />`.
   - Implement **at least 1 example of loading the data in the component** (e.g., `<MyChordDiagram />` with the data loaded in onMount)
   - Implement **at least 1 example of loading the data in the parent page and passing it to the component** using `props` (e.g., `<MyChordDiagram :data="chartData"/>` with the data loaded in the onMount of the parent).
   - Implement at least **1 example of linking** using Vue (e.g., clicking a line in a multi-line chart updates a donut chart for the corresponding country).
   - Include a minimum of **4 D3 charts** from this list (see examples in [D3 Gallery in Observable](https://observablehq.com/@d3/gallery)):
     - Treemap
     - Zoomable circle packing
     - Sunburst
     - Chord diagram
     - Force-directed graph
     - Stacked bar charts
     - Pie or Donut Chart
     - Multi-line chart
     - Parallel coordinates chart
     - Difference chart
   - Use color scales available in D3 as appropriate (e.g., same color for the same country).

### 4. Document Use of GenAI

## Submission

Document your work in the template provided in the [SUBMISSION.md](SUBMISSION.md).

## Rubric

| Excellent (4–5 pts) | Satisfactory (2–3 pts) | Needs Improvement (0–1 pts) |
|----------------------|------------------------|-----------------------------|
| **Dashboard** is fully functional, built with Vue and Bootstrap. All dependencies are installed locally (no CDN use). The app includes 4 working routes/pages. | Dashboard mostly works but has issues. Some dependencies are missing or incorrectly configured. | Dashboard incomplete or nonfunctional. Bootstrap or routing not implemented. Dependencies not installed locally. |
| **Charts:** At least 4 D3 charts from the approved list are implemented as Vue components. Charts use proper color scales, legends, and interactivity. Includes examples of: (a) data loaded inside a component, (b) data passed via props, and (c) at least one linked interaction between charts. | Fewer than 4 D3 charts, or charts missing required features (no legends, no color scales, or no linking). Some charts are static or broken. | Charts missing or mostly nonfunctional. No D3 integration or interactivity. |
| **Functionality & Code Quality:** Dashboard runs without console errors in Chrome. Folder structure, components, and data files are well organized. | Minor console warnings or errors. Code works but lacks organization or consistency. | Major runtime or build errors prevent the dashboard from loading. Poor or disorganized code structure. |
| **Documentation:** README.md clearly explains installation, dependencies, and running instructions. Submission includes required documentation in `SUBMISSION.md`. | Documentation present but unclear or incomplete. Missing setup steps or unclear chart descriptions. | README.md or SUBMISSION.md missing or insufficient to reproduce project. |
| **Use of Generative AI:** Use of AI tools is clearly documented, showing how they assisted in design, coding, or debugging. | AI used, but documentation is vague or incomplete. | AI use is not documented or unclear. |

## Homework Guidelines

- Homework repository must be updated before the deadline
- **Commits after the deadline will not be considered unless requested**
- Late policy: **Only work submitted after the deadline is penalized**. A penalty of 10% of the total available points applies for each late day; any delay of less than 24 hours counts as one full day.
- Homework is expected to work in Chrome using the latest available Node LTS with up-to-date Node packages
